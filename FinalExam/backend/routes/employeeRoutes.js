
const express = require("express");
const router = express.Router();

const {
    getEmployees,
    getEmployeeById,
    createEmployee,
    updateEmployee,
    deleteEmployee
} = require("../controllers/employeeController");

const {
    authMiddleware,
    authorizeRoles
} = require("../middleware/authMiddleware");

// Tất cả API nhân viên chỉ dành cho Admin
router.use(authMiddleware, authorizeRoles("admin"));

router.get("/", getEmployees);
router.get("/:id", getEmployeeById);
router.post("/", createEmployee);
router.put("/:id", updateEmployee);
router.delete("/:id", deleteEmployee);

module.exports = router;
