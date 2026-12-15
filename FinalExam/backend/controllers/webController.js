
const User = require("../models/User");
const bcrypt = require("bcryptjs");

exports.showLogin = (req, res) => {
    if (req.session.user) {
        return res.redirect("/dashboard");
    }

    res.render("login", {
        title: "Đăng nhập - Staff Shift",
        error: null
    });
};

exports.login = async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).render("login", {
                title: "Đăng nhập - Staff Shift",
                error: "Vui lòng nhập đầy đủ tài khoản và mật khẩu!"
            });
        }

        const user = await User.findOne({ username });

        if (!user || !user.isActive) {
            return res.status(401).render("login", {
                title: "Đăng nhập - Staff Shift",
                error: "Tài khoản hoặc mật khẩu không chính xác!"
            });
        }

        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            return res.status(401).render("login", {
                title: "Đăng nhập - Staff Shift",
                error: "Tài khoản hoặc mật khẩu không chính xác!"
            });
        }

        req.session.user = {
            id: user._id,
            username: user.username,
            role: user.role
        };

        res.redirect("/dashboard");
    } catch (error) {
        console.error("Lỗi đăng nhập website:", error);

        res.status(500).render("login", {
            title: "Đăng nhập - Staff Shift",
            error: "Đã xảy ra lỗi máy chủ. Vui lòng thử lại!"
        });
    }
};

exports.dashboard = (req, res) => {
    res.render("dashboard", {
        title: "Trang quản lý - Staff Shift",
        user: req.session.user
    });
};

exports.logout = (req, res) => {
    req.session.destroy(() => {
        res.redirect("/login");
    });
};
