
const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();

const Employee = require("../models/Employee");
const Shift = require("../models/Shift");
const Attendance = require("../models/Attendance");
const ShiftRequest = require("../models/ShiftRequest");

function employeeAuth(req, res, next) {
    if (!req.session.user) {
        return res.redirect("/login");
    }

    if (req.session.user.role !== "user") {
        return res.redirect("/dashboard");
    }

    next();
}

async function getCurrentEmployee(req) {
    return Employee.findOne({
        userId: req.session.user.id,
        status: "active"
    });
}

// ===================================
// CA LÀM CỦA TÔI
// ===================================
router.get("/my-shifts", employeeAuth, async (req, res) => {
    try {
        const employee = await getCurrentEmployee(req);

        if (!employee) {
            return res.status(404).send("Không tìm thấy hồ sơ nhân viên");
        }

        const shifts = await Shift.find({
            employeeId: employee._id
        }).sort({ date: 1 });

        res.render("my-shifts", {
            user: req.session.user,
            employee,
            shifts
        });
    } catch (error) {
        console.error(error);
        res.status(500).send("Không thể tải ca làm việc");
    }
});

// ===================================
// LỊCH SỬ CHẤM CÔNG
// ===================================
router.get("/my-attendance", employeeAuth, async (req, res) => {
    try {
        const employee = await getCurrentEmployee(req);

        if (!employee) {
            return res.status(404).send("Không tìm thấy hồ sơ nhân viên");
        }

        const attendances = await Attendance.find({
            employeeId: employee._id
        })
            .populate("shiftId")
            .sort({ createdAt: -1 });

        res.render("my-attendance", {
            user: req.session.user,
            employee,
            attendances
        });
    } catch (error) {
        console.error(error);
        res.status(500).send("Không thể tải lịch sử chấm công");
    }
});

// ===================================
// DANH SÁCH YÊU CẦU
// ===================================
router.get("/my-requests", employeeAuth, async (req, res) => {
    try {
        const employee = await getCurrentEmployee(req);

        if (!employee) {
            return res.status(404).send("Không tìm thấy hồ sơ nhân viên");
        }

        const [requests, shifts, employees] = await Promise.all([
            ShiftRequest.find({
                employeeId: employee._id
            })
                .populate("shiftId")
                .populate("targetEmployeeId")
                .sort({ createdAt: -1 }),

            Shift.find({
                employeeId: employee._id,
                status: "scheduled"
            }).sort({ date: 1 }),

            Employee.find({
                status: "active",
                _id: { $ne: employee._id }
            }).sort({ fullName: 1 })
        ]);

        res.render("my-requests", {
            user: req.session.user,
            employee,
            requests,
            shifts,
            employees
        });
    } catch (error) {
        console.error(error);
        res.status(500).send("Không thể tải yêu cầu");
    }
});

// ===================================
// GỬI YÊU CẦU ĐỔI CA / XIN NGHỈ
// ===================================
router.post("/my-requests", employeeAuth, async (req, res) => {
    try {
        const employee = await getCurrentEmployee(req);

        if (!employee) {
            return res.status(404).send("Không tìm thấy hồ sơ nhân viên");
        }

        const {
            requestType,
            shiftId,
            targetEmployeeId,
            reason
        } = req.body;

        if (!["swap", "leave"].includes(requestType)) {
            return res.status(400).send("Loại yêu cầu không hợp lệ");
        }

        if (!reason || !reason.trim()) {
            return res.status(400).send("Vui lòng nhập lý do");
        }

        if (!mongoose.isValidObjectId(shiftId)) {
            return res.status(400).send("Mã ca làm không hợp lệ");
        }

        const shift = await Shift.findOne({
            _id: shiftId,
            employeeId: employee._id,
            status: "scheduled"
        });

        if (!shift) {
            return res.status(400).send("Ca làm không hợp lệ");
        }

        let targetId;

        if (requestType === "swap") {
            if (!mongoose.isValidObjectId(targetEmployeeId)) {
                return res.status(400).send("Vui lòng chọn nhân viên đổi ca");
            }

            const targetEmployee = await Employee.findOne({
                _id: targetEmployeeId,
                status: "active"
            });

            if (!targetEmployee || targetEmployee._id.equals(employee._id)) {
                return res.status(400).send("Nhân viên đổi ca không hợp lệ");
            }

            targetId = targetEmployee._id;
        }

        await ShiftRequest.create({
            employeeId: employee._id,
            requestType,
            shiftId: shift._id,
            targetEmployeeId: targetId,
            reason: reason.trim()
        });

        res.redirect("/my-requests");
    } catch (error) {
        console.error(error);
        res.status(500).send("Không thể gửi yêu cầu");
    }
});

module.exports = router;
