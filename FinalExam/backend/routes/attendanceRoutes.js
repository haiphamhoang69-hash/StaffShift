
const express = require("express");
const router = express.Router();

const {
    checkIn,
    checkOut,
    getAttendances,
    getMyAttendances
} = require("../controllers/attendanceController");

const {
    authMiddleware,
    authorizeRoles
} = require("../middleware/authMiddleware");

router.use(authMiddleware);

// Nhân viên xem lịch sử chấm công của mình
router.get("/my", getMyAttendances);

// Admin xem tất cả lịch sử chấm công
router.get("/", authorizeRoles("admin"), getAttendances);

// Nhân viên chấm công vào ca
router.post("/check-in", authorizeRoles("user"), checkIn);

// Nhân viên chấm công kết thúc ca
router.put("/:id/check-out", authorizeRoles("user"), checkOut);

module.exports = router;
