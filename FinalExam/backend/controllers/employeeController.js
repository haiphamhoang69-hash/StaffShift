
const Employee = require("../models/Employee");
const User = require("../models/User");
const bcrypt = require("bcryptjs");

// Lấy danh sách và tìm kiếm nhân viên
const getEmployees = async (req, res) => {
    try {
        const { q, status } = req.query;

        const filter = {};

        if (status) {
            filter.status = status;
        }

        if (q) {
            const keyword = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            filter.$or = [
                { fullName: { $regex: keyword, $options: "i" } },
                { phone: { $regex: keyword, $options: "i" } },
                { email: { $regex: keyword, $options: "i" } }
            ];
        }

        const employees = await Employee.find(filter)
            .populate("userId", "username role isActive")
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            total: employees.length,
            employees
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Lỗi lấy danh sách nhân viên!"
        });
    }
};

// Lấy chi tiết nhân viên
const getEmployeeById = async (req, res) => {
    try {
        const employee = await Employee.findById(req.params.id)
            .populate("userId", "username role isActive");

        if (!employee) {
            return res.status(404).json({
                success: false,
                message: "Không tìm thấy nhân viên!"
            });
        }

        res.status(200).json({
            success: true,
            employee
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: "ID nhân viên không hợp lệ!"
        });
    }
};

// Thêm nhân viên và tạo tài khoản đăng nhập
const createEmployee = async (req, res) => {
    let createdUser;

    try {
        const {
            username,
            password,
            fullName,
            phone,
            email,
            position,
            address
        } = req.body;

        if (!username || !password || !fullName || !phone) {
            return res.status(400).json({
                success: false,
                message: "Vui lòng nhập username, password, họ tên và số điện thoại!"
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Mật khẩu phải có ít nhất 8 ký tự!"
            });
        }

        const existingUser = await User.findOne({ username });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "Tên đăng nhập đã tồn tại!"
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        createdUser = await User.create({
            username,
            password: hashedPassword,
            role: "user"
        });

        const employee = await Employee.create({
            userId: createdUser._id,
            fullName,
            phone,
            email,
            position,
            address
        });

        res.status(201).json({
            success: true,
            message: "Thêm nhân viên thành công!",
            employee
        });

    } catch (error) {
        if (createdUser) {
            await User.findByIdAndDelete(createdUser._id);
        }

        res.status(500).json({
            success: false,
            message: "Không thể thêm nhân viên!",
            error: error.message
        });
    }
};

// Cập nhật nhân viên
const updateEmployee = async (req, res) => {
    try {
        const {
            fullName,
            phone,
            email,
            position,
            address,
            status
        } = req.body;

        const employee = await Employee.findById(req.params.id);

        if (!employee) {
            return res.status(404).json({
                success: false,
                message: "Không tìm thấy nhân viên!"
            });
        }

        if (status && !["active", "inactive"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Trạng thái không hợp lệ!"
            });
        }

        Object.assign(employee, {
            fullName: fullName ?? employee.fullName,
            phone: phone ?? employee.phone,
            email: email ?? employee.email,
            position: position ?? employee.position,
            address: address ?? employee.address,
            status: status ?? employee.status
        });

        await employee.save();

        if (status) {
            await User.findByIdAndUpdate(employee.userId, {
                isActive: status === "active"
            });
        }

        res.status(200).json({
            success: true,
            message: "Cập nhật nhân viên thành công!",
            employee
        });

    } catch (error) {
        res.status(400).json({
            success: false,
            message: "Không thể cập nhật nhân viên!",
            error: error.message
        });
    }
};

// Xóa nhân viên (ngừng hoạt động tài khoản)
const deleteEmployee = async (req, res) => {
    try {
        const employee = await Employee.findById(req.params.id);

        if (!employee) {
            return res.status(404).json({
                success: false,
                message: "Không tìm thấy nhân viên!"
            });
        }

        employee.status = "inactive";
        await employee.save();

        await User.findByIdAndUpdate(employee.userId, {
            isActive: false
        });

        res.status(200).json({
            success: true,
            message: "Đã ngừng hoạt động nhân viên!"
        });

    } catch (error) {
        res.status(400).json({
            success: false,
            message: "Không thể xóa nhân viên!"
        });
    }
};

module.exports = {
    getEmployees,
    getEmployeeById,
    createEmployee,
    updateEmployee,
    deleteEmployee
};
