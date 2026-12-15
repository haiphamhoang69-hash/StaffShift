
const express = require("express");
const router = express.Router();

const Attendance = require("../models/Attendance");
const Employee = require("../models/Employee");

function adminAuth(req, res, next) {
    if (!req.session.user) {
        return res.redirect("/login");
    }

    if (req.session.user.role !== "admin") {
        return res.redirect("/dashboard");
    }

    next();
}

// Trang quản lý chấm công
router.get("/attendance", adminAuth, async (req, res) => {
    try {
        const { date, employeeId, status } = req.query;

        const filter = {};

        if (employeeId) {
            filter.employeeId = employeeId;
        }

        if (status) {
            filter.status = status;
        }

        if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
            const start = new Date(`${date}T00:00:00+07:00`);
            const end = new Date(`${date}T00:00:00+07:00`);
            end.setDate(end.getDate() + 1);

            filter["checkIn.time"] = {
                $gte: start,
                $lt: end
            };
        }

        const [attendances, employees] = await Promise.all([
            Attendance.find(filter)
                .populate({
                    path: "employeeId",
                    match: { status: "active" }
                })
                .populate("shiftId")
                .sort({ createdAt: -1 }),

            Employee.find({ status: "active" }).sort({ fullName: 1 })
        ]);

        const formattedAttendances = attendances
            .filter(item => item.employeeId && item.shiftId)
            .map(item => ({
                ...item.toObject(),
                employeeName: item.employeeId.fullName,
                shiftName: item.shiftId.shiftName
            }));

        res.render("attendance", {
            user: req.session.user,
            attendances: formattedAttendances,
            employees,
            filters: {
                date: date || "",
                employeeId: employeeId || "",
                status: status || ""
            }
        });

    } catch (error) {
        console.error("WEB ATTENDANCE ERROR:", error);
        res.status(500).send("Không thể tải danh sách chấm công");
    }
});

module.exports = router;
