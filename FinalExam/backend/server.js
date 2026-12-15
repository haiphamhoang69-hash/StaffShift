
const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const path = require("path");
const session = require("express-session");
const bcrypt = require("bcryptjs");

const connectDB = require("./config/db");
const User = require("./models/User");

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// ===================================
// MIDDLEWARE
// ===================================
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ===================================
// PUG CONFIGURATION
// ===================================
app.set("view engine", "pug");
app.set("views", path.join(__dirname, "views"));

// ===================================
// STATIC FILES
// ===================================
app.use(express.static(path.join(__dirname, "public")));

// ===================================
// SESSION
// ===================================
app.use(session({
    secret: process.env.SESSION_SECRET || "staff_shift_session_2026",
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000,
        sameSite: "lax"
    }
}));

// ===================================
// CREATE DEFAULT ADMIN
// ===================================
async function createDefaultAdmin() {
    try {
        const username = process.env.ADMIN_USERNAME || "admin";
        const password = process.env.ADMIN_PASSWORD || "123";

        const existingAdmin = await User.findOne({ username });

        if (existingAdmin) {
            console.log("Admin account already exists!");
            return;
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        await User.create({
            username,
            password: hashedPassword,
            role: "admin",
            isActive: true
        });

        console.log("Default admin account created!");
    } catch (error) {
        console.error("CREATE ADMIN ERROR:", error);
        throw error;
    }
}

// ===================================
// REST API ROUTES
// ===================================
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/employees", require("./routes/employeeRoutes"));
app.use("/api/shifts", require("./routes/shiftRoutes"));
app.use("/api/attendance", require("./routes/attendanceRoutes"));
app.use("/api/requests", require("./routes/requestRoutes"));

// ===================================
// WEBSITE - HOME
// ===================================
app.get("/", (req, res) => {
    if (req.session.user) {
        return res.redirect("/dashboard");
    }

    res.redirect("/login");
});

// ===================================
// WEBSITE - LOGIN
// ===================================
app.get("/login", (req, res) => {
    if (req.session.user) {
        return res.redirect("/dashboard");
    }

    res.render("login", {
        message: null
    });
});

// ===================================
// WEBSITE - PROCESS LOGIN
// ===================================
app.post("/web/login", async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).render("login", {
                message: "Vui lòng nhập đầy đủ thông tin"
            });
        }

        const user = await User.findOne({
            username: username.trim(),
            isActive: true
        });

        if (!user) {
            return res.status(401).render("login", {
                message: "Tên đăng nhập hoặc mật khẩu không chính xác"
            });
        }

        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            return res.status(401).render("login", {
                message: "Tên đăng nhập hoặc mật khẩu không chính xác"
            });
        }

        req.session.regenerate((error) => {
            if (error) {
                console.error(error);

                return res.status(500).render("login", {
                    message: "Không thể tạo phiên đăng nhập"
                });
            }

            req.session.user = {
                id: user._id.toString(),
                username: user.username,
                role: user.role
            };

            req.session.save((saveError) => {
                if (saveError) {
                    console.error(saveError);

                    return res.status(500).render("login", {
                        message: "Không thể lưu phiên đăng nhập"
                    });
                }

                res.redirect("/dashboard");
            });
        });

    } catch (error) {
        console.error("LOGIN ERROR:", error);

        res.status(500).render("login", {
            message: "Đã xảy ra lỗi khi đăng nhập"
        });
    }
});

// ===================================
// WEBSITE - DASHBOARD
// ===================================
app.get("/dashboard", (req, res) => {
    if (!req.session.user) {
        return res.redirect("/login");
    }

    res.render("dashboard", {
        user: req.session.user
    });
});

// ===================================
// WEBSITE - LOGOUT
// ===================================
app.get("/logout", (req, res) => {
    req.session.destroy((error) => {
        if (error) {
            console.error(error);
            return res.status(500).send("Không thể đăng xuất");
        }

        res.clearCookie("connect.sid");
        res.redirect("/login");
    });
});

// ===================================
// ADMIN WEBSITE ROUTES
// ===================================
app.use("/", require("./routes/webRoutes"));
app.use("/", require("./routes/attendanceWebRoutes"));
app.use("/", require("./routes/requestWebRoutes"));

// ===================================
// EMPLOYEE WEBSITE ROUTES
// ===================================
app.use("/", require("./routes/myWebRoutes"));

// ===================================
// 404 HANDLER
// ===================================
app.use((req, res) => {
    res.status(404).send("Không tìm thấy trang hoặc API yêu cầu");
});

// ===================================
// ERROR HANDLER
// ===================================
app.use((error, req, res, next) => {
    console.error("SERVER ERROR:", error);

    res.status(error.status || 500).json({
        success: false,
        message: error.message || "Lỗi máy chủ"
    });
});

// ===================================
// CONNECT DATABASE & START SERVER
// ===================================
async function startServer() {
    try {
        await connectDB();

        // Tạo tài khoản Admin nếu chưa tồn tại
        await createDefaultAdmin();

        app.listen(PORT, () => {
            console.log("==================================");
            console.log("STAFF SHIFT SERVER STARTED");
            console.log(`Website: http://localhost:${PORT}`);
            console.log(`Login: http://localhost:${PORT}/login`);
            console.log(`API: http://localhost:${PORT}/api`);
            console.log("==================================");
        });

    } catch (error) {
        console.error("Không thể khởi động server:", error);
        process.exit(1);
    }
}

startServer();
