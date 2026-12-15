
const express = require("express");
const bcrypt = require("bcryptjs");

const router = express.Router();

const User = require("../models/User");
const Employee = require("../models/Employee");
const Shift = require("../models/Shift");

function adminAuth(req, res, next) {
    if (!req.session.user) return res.redirect("/login");
    if (req.session.user.role !== "admin") return res.redirect("/dashboard");
    next();
}

// =========================
// QUẢN LÝ NHÂN VIÊN
// =========================

router.get("/employees", adminAuth, async (req, res) => {
    try {
        const keyword = req.query.keyword || "";

        const employees = await Employee.find({
            status: "active",
            fullName: { $regex: keyword, $options: "i" }
        }).populate("userId");

        res.render("employees", {
            user: req.session.user,
            employees,
            keyword,
            message: null
        });
    } catch (error) {
        console.error(error);
        res.status(500).send("Lỗi tải danh sách nhân viên");
    }
});

router.get("/employees/new", adminAuth, (req, res) => {
    res.render("employee-form", {
        user: req.session.user,
        message: null
    });
});

router.post("/employees/new", adminAuth, async (req, res) => {
    try {
        const {
            fullName, username, password,
            phone, email, position, address
        } = req.body;

        if (!fullName || !username || !password) {
            return res.status(400).send("Vui lòng nhập đầy đủ thông tin bắt buộc");
        }

        const existingUser = await User.findOne({ username });

        if (existingUser) {
            return res.status(400).send("Tên đăng nhập đã tồn tại");
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const newUser = await User.create({
            username,
            password: hashedPassword,
            role: "user",
            isActive: true
        });

        await Employee.create({
            userId: newUser._id,
            fullName,
            phone,
            email,
            position,
            address,
            status: "active"
        });

        res.redirect("/employees");
    } catch (error) {
        console.error(error);
        res.status(500).send("Không thể thêm nhân viên");
    }
});

router.get("/employees/edit/:id", adminAuth, async (req, res) => {
    try {
        const employee = await Employee.findById(req.params.id);

        if (!employee) {
            return res.status(404).send("Không tìm thấy nhân viên");
        }

        res.render("employee-edit", {
            user: req.session.user,
            employee,
            message: null
        });
    } catch (error) {
        console.error(error);
        res.status(500).send("Lỗi tải thông tin nhân viên");
    }
});

router.post("/employees/edit/:id", adminAuth, async (req, res) => {
    try {
        const {
            fullName, phone, email,
            position, address, status
        } = req.body;

        const employee = await Employee.findById(req.params.id);

        if (!employee) {
            return res.status(404).send("Không tìm thấy nhân viên");
        }

        employee.fullName = fullName;
        employee.phone = phone;
        employee.email = email;
        employee.position = position;
        employee.address = address;
        employee.status = status;

        await employee.save();

        if (status === "inactive") {
            await Shift.deleteMany({ employeeId: employee._id });

            await User.findByIdAndUpdate(employee.userId, {
                isActive: false
            });
        } else {
            await User.findByIdAndUpdate(employee.userId, {
                isActive: true
            });
        }

        res.redirect("/employees");
    } catch (error) {
        console.error(error);
        res.status(500).send("Không thể cập nhật nhân viên");
    }
});

// Xóa nhân viên và toàn bộ ca làm việc của nhân viên đó
router.post("/employees/delete/:id", adminAuth, async (req, res) => {
    try {
        const employee = await Employee.findById(req.params.id);

        if (!employee) {
            return res.status(404).send("Không tìm thấy nhân viên");
        }

        // Xóa tất cả ca làm việc được phân công cho nhân viên
        await Shift.deleteMany({
            employeeId: employee._id
        });

        // Ngừng hoạt động nhân viên
        employee.status = "inactive";
        await employee.save();

        // Khóa tài khoản nhân viên
        await User.findByIdAndUpdate(employee.userId, {
            isActive: false
        });

        res.redirect("/employees");
    } catch (error) {
        console.error(error);
        res.status(500).send("Không thể xóa nhân viên");
    }
});

// =========================
// QUẢN LÝ CA LÀM VIỆC
// =========================

router.get("/shifts", adminAuth, async (req, res) => {
    try {
        const shifts = await Shift.find({
            employeeId: { $ne: null }
        })
            .populate({
                path: "employeeId",
                match: { status: "active" }
            })
            .sort({ date: -1 });

        // Chỉ hiển thị ca còn nhân viên đang hoạt động
        const formattedShifts = shifts
            .filter(shift => shift.employeeId)
            .map(shift => ({
                ...shift.toObject(),
                employeeName: shift.employeeId.fullName
            }));

        res.render("shifts", {
            user: req.session.user,
            shifts: formattedShifts
        });
    } catch (error) {
        console.error(error);
        res.status(500).send("Lỗi tải danh sách ca làm việc");
    }
});

router.get("/shifts/new", adminAuth, async (req, res) => {
    try {
        const employees = await Employee.find({ status: "active" });

        res.render("shift-form", {
            user: req.session.user,
            employees
        });
    } catch (error) {
        console.error(error);
        res.status(500).send("Lỗi tải danh sách nhân viên");
    }
});

router.post("/shifts/new", adminAuth, async (req, res) => {
    try {
        const {
            employeeId, shiftName, date,
            startTime, endTime, note
        } = req.body;

        if (!employeeId || !shiftName || !date || !startTime || !endTime) {
            return res.status(400).send("Vui lòng nhập đầy đủ thông tin ca làm");
        }

        if (startTime >= endTime) {
            return res.status(400).send("Giờ kết thúc phải sau giờ bắt đầu");
        }

        const employee = await Employee.findOne({
            _id: employeeId,
            status: "active"
        });

        if (!employee) {
            return res.status(400).send("Nhân viên không hợp lệ");
        }

        await Shift.create({
            employeeId,
            shiftName,
            date,
            startTime,
            endTime,
            note,
            status: "scheduled"
        });

        res.redirect("/shifts");
    } catch (error) {
        console.error(error);
        res.status(500).send("Không thể thêm ca làm việc");
    }
});

router.get("/shifts/edit/:id", adminAuth, async (req, res) => {
    try {
        const shift = await Shift.findById(req.params.id)
            .populate("employeeId");

        if (!shift) {
            return res.status(404).send("Không tìm thấy ca làm việc");
        }

        if (shift.status !== "scheduled") {
            return res.status(400).send("Chỉ có thể sửa ca đang được lên lịch");
        }

        const employees = await Employee.find({ status: "active" });

        const shiftData = {
            ...shift.toObject(),
            employeeId: shift.employeeId
                ? shift.employeeId._id.toString()
                : ""
        };

        res.render("shift-edit", {
            user: req.session.user,
            shift: shiftData,
            employees
        });
    } catch (error) {
        console.error(error);
        res.status(500).send("Lỗi tải thông tin ca làm việc");
    }
});

router.post("/shifts/edit/:id", adminAuth, async (req, res) => {
    try {
        const {
            employeeId, shiftName, date,
            startTime, endTime, note
        } = req.body;

        if (!employeeId || !shiftName || !date || !startTime || !endTime) {
            return res.status(400).send("Vui lòng nhập đầy đủ thông tin");
        }

        if (startTime >= endTime) {
            return res.status(400).send("Giờ kết thúc phải sau giờ bắt đầu");
        }

        const shift = await Shift.findById(req.params.id);

        if (!shift) {
            return res.status(404).send("Không tìm thấy ca làm việc");
        }

        if (shift.status !== "scheduled") {
            return res.status(400).send("Không thể sửa ca đã hoàn thành hoặc đã hủy");
        }

        const employee = await Employee.findOne({
            _id: employeeId,
            status: "active"
        });

        if (!employee) {
            return res.status(400).send("Nhân viên không hợp lệ");
        }

        shift.employeeId = employeeId;
        shift.shiftName = shiftName;
        shift.date = date;
        shift.startTime = startTime;
        shift.endTime = endTime;
        shift.note = note;

        await shift.save();

        res.redirect("/shifts");
    } catch (error) {
        console.error(error);
        res.status(500).send("Không thể cập nhật ca làm việc");
    }
});

router.post("/shifts/cancel/:id", adminAuth, async (req, res) => {
    try {
        const shift = await Shift.findById(req.params.id);

        if (!shift) {
            return res.status(404).send("Không tìm thấy ca làm việc");
        }

        if (shift.status !== "scheduled") {
            return res.status(400).send("Ca này không thể hủy");
        }

        shift.status = "cancelled";
        await shift.save();

        res.redirect("/shifts");
    } catch (error) {
        console.error(error);
        res.status(500).send("Không thể hủy ca làm việc");
    }
});

module.exports = router;
