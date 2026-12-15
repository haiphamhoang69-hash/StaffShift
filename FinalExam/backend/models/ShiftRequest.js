
const mongoose = require("mongoose");

const shiftRequestSchema = new mongoose.Schema({
    employeeId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Employee",
        required: true
    },
    requestType: {
        type: String,
        enum: ["swap", "leave"],
        required: true
    },
    shiftId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Shift"
    },
    targetEmployeeId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Employee"
    },
    reason: {
        type: String,
        required: true
    },
    status: {
        type: String,
        enum: ["pending", "approved", "rejected", "cancelled"],
        default: "pending"
    },
    adminNote: String
}, { timestamps: true });

module.exports = mongoose.model("ShiftRequest", shiftRequestSchema);
