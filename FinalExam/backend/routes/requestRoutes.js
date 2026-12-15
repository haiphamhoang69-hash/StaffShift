
const express = require("express");
const router = express.Router();

const {
    createRequest,
    getMyRequests,
    getAllRequests,
    approveRequest,
    rejectRequest,
    cancelRequest
} = require("../controllers/requestController");

const {
    authMiddleware,
    authorizeRoles
} = require("../middleware/authMiddleware");

router.use(authMiddleware);

// Nhân viên
router.get("/my", authorizeRoles("user"), getMyRequests);
router.post("/", authorizeRoles("user"), createRequest);
router.put("/:id/cancel", authorizeRoles("user"), cancelRequest);

// Admin
router.get("/", authorizeRoles("admin"), getAllRequests);
router.put("/:id/approve", authorizeRoles("admin"), approveRequest);
router.put("/:id/reject", authorizeRoles("admin"), rejectRequest);

module.exports = router;
