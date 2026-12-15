
const express = require("express");
const router = express.Router();

const {
    getShifts,
    getMyShifts,
    getShiftById,
    createShift,
    updateShift,
    deleteShift
} = require("../controllers/shiftController");

const {
    authMiddleware,
    authorizeRoles
} = require("../middleware/authMiddleware");

router.use(authMiddleware);

// Nhân viên xem lịch của mình
router.get("/my", getMyShifts);

// Admin xem và quản lý tất cả ca
router.get("/", authorizeRoles("admin"), getShifts);
router.post("/", authorizeRoles("admin"), createShift);
router.put("/:id", authorizeRoles("admin"), updateShift);
router.delete("/:id", authorizeRoles("admin"), deleteShift);

// Xem chi tiết: có kiểm tra quyền sở hữu
router.get("/:id", getShiftById);

module.exports = router;
