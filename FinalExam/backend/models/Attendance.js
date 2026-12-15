
const mongoose = require("mongoose");

const attendanceSchema = new mongoose.Schema({
    employeeId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Employee",
        required: true
    },
    shiftId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Shift",
        required: true
    },
    checkIn: {
        time: Date,
        latitude: Number,
        longitude: Number
    },
    checkOut: {
        time: Date,
        latitude: Number,
        longitude: Number
    },
    status: {
        type: String,
        enum: ["present", "late", "absent"],
        default: "present"
    }
}, { timestamps: true });

module.exports = mongoose.model("Attendance", attendanceSchema);
