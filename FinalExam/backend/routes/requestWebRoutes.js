
const express = require("express");
const mongoose = require("mongoose");

const router = express.Router();

const ShiftRequest = require("../models/ShiftRequest");
const Employee = require("../models/Employee");
const Shift = require("../models/Shift");

function adminAuth(req, res, next) {
    if (!req.session.user) {
        return res.redirect("/login");
    }

    if (req.session.user.role !== "admin") {
        return res.redirect("/dashboard");
    }

    next();
}

// DANH SÁCH YÊU CẦU
router.get("/requests", adminAuth, async (req, res) => {
    try {
        const requests = await ShiftRequest.find()
            .populate("employeeId")
            .populate("shiftId")
            .populate("targetEmployeeId")
            .sort({ createdAt: -1 });

        const formattedRequests = requests.map(request => {
            const data = request.toObject();

            data.employeeName = request.employeeId
                ? request.employeeId.fullName
                : "Nhân viên không tồn tại";

            data.shiftName = request.shiftId
                ? request.shiftId.shiftName
                : "Ca làm không tồn tại";

            data.targetEmployeeName = request.targetEmployeeId
                ? request.targetEmployeeId.fullName
                : "Chưa có";

            return data;
        });

        res.render("requests", {
            user: req.session.user,
            requests: formattedRequests
        });

    } catch (error) {
        console.error("REQUEST PAGE ERROR:", error);
        res.status(500).send("Không thể tải danh sách yêu cầu");
    }
});

// DUYỆT YÊU CẦU
router.post("/requests/approve/:id", adminAuth, async (req, res) => {
    try {
        const { adminNote } = req.body;

        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).send("ID yêu cầu không hợp lệ");
        }

        const request = await ShiftRequest.findById(req.params.id);

        if (!request) {
            return res.status(404).send("Không tìm thấy yêu cầu");
        }

        if (request.status !== "pending") {
            return res.status(400).send("Yêu cầu này đã được xử lý");
        }

        if (request.requestType === "swap") {
            if (!request.shiftId || !request.targetEmployeeId) {
                return res.status(400).send("Yêu cầu đổi ca thiếu thông tin");
            }

            const [shift, targetEmployee] = await Promise.all([
                Shift.findById(request.shiftId),
                Employee.findOne({
                    _id: request.targetEmployeeId,
                    status: "active"
                })
            ]);

            if (!shift) {
                return res.status(404).send("Không tìm thấy ca làm việc");
            }

            if (!targetEmployee) {
                return res.status(400).send("Nhân viên nhận ca không hợp lệ");
            }

            if (shift.status !== "scheduled") {
                return res.status(400).send("Ca làm việc không còn ở trạng thái chờ thực hiện");
            }

            if (shift.employeeId.toString() !== request.employeeId.toString()) {
                return res.status(400).send("Ca làm việc đã được thay đổi nhân viên");
            }

            shift.employeeId = request.targetEmployeeId;
            await shift.save();
        }

        request.status = "approved";
        request.adminNote = adminNote || "";
        await request.save();

        res.redirect("/requests");

    } catch (error) {
        console.error("APPROVE REQUEST ERROR:", error);
        res.status(500).send("Không thể duyệt yêu cầu");
    }
});

// TỪ CHỐI YÊU CẦU
router.post("/requests/reject/:id", adminAuth, async (req, res) => {
    try {
        const { adminNote } = req.body;

        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).send("ID yêu cầu không hợp lệ");
        }

        const request = await ShiftRequest.findById(req.params.id);

        if (!request) {
            return res.status(404).send("Không tìm thấy yêu cầu");
        }

        if (request.status !== "pending") {
            return res.status(400).send("Yêu cầu này đã được xử lý");
        }

        request.status = "rejected";
        request.adminNote = adminNote || "";

        await request.save();

        res.redirect("/requests");

    } catch (error) {
        console.error("REJECT REQUEST ERROR:", error);
        res.status(500).send("Không thể từ chối yêu cầu");
    }
});

module.exports = router;
