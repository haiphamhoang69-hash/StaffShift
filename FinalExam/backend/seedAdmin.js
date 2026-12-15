
require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("./models/User");

const createAdmin = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI);

        const username = process.env.ADMIN_USERNAME;
        const password = process.env.ADMIN_PASSWORD;

        if (!username || !password || password.length < 8) {
            throw new Error("Thiếu tài khoản Admin hoặc mật khẩu quá ngắn!");
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        await User.findOneAndUpdate(
            { username },
            {
                username,
                password: hashedPassword,
                role: "admin",
                isActive: true
            },
            { upsert: true, new: true, runValidators: true }
        );

        console.log("Tạo tài khoản Admin thành công!");
        console.log("Username:", username);

    } catch (error) {
        console.error("Lỗi:", error.message);
    } finally {
        await mongoose.disconnect();
    }
};

createAdmin();
