
const Shift = require("../models/Shift");
const Employee = require("../models/Employee");

// Admin: xem danh sách ca và tìm kiếm
const getShifts = async (req, res) => {
    try {
        const { date, status, employeeId } = req.query;
        const filter = {};

        if (date) {
            const start = new Date(`${date}T00:00:00`);
            const end = new Date(`${date}T23:59:59.999`);

            if (isNaN(start.getTime())) {
                return res.status(400).json({
                    success: false,
                    message: "Ngày không hợp lệ!"
                });
            }

            filter.date = { $gte: start, $lte: end };
        }

        if (status) filter.status = status;
        if (employeeId) filter.employeeId = employeeId;

        const shifts = await Shift.find(filter)
            .populate("employeeId", "fullName phone")
            .sort({ date: 1, startTime: 1 });

        res.status(200).json({
            success: true,
            total: shifts.length,
            shifts
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Không thể lấy danh sách ca làm!"
        });
    }
};

// Nhân viên: xem lịch làm của chính mình
const getMyShifts = async (req, res) => {
    try {
        const employee = await Employee.findOne({
            userId: req.user.id
        });

        if (!employee) {
            return res.status(404).json({
                success: false,
                message: "Không tìm thấy hồ sơ nhân viên!"
            });
        }

        const shifts = await Shift.find({
            employeeId: employee._id
        }).sort({ date: 1, startTime: 1 });

        res.status(200).json({
            success: true,
            total: shifts.length,
            shifts
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Không thể lấy lịch làm việc!"
        });
    }
};

// Xem chi tiết ca làm
const getShiftById = async (req, res) => {
    try {
        const shift = await Shift.findById(req.params.id)
            .populate("employeeId", "fullName phone");

        if (!shift) {
            return res.status(404).json({
                success: false,
                message: "Không tìm thấy ca làm!"
            });
        }

        // Nhân viên chỉ được xem ca của mình
        if (req.user.role === "user") {
            const employee = await Employee.findOne({
                userId: req.user.id
            });

            if (!employee ||
                shift.employeeId._id.toString() !== employee._id.toString()) {
                return res.status(403).json({
                    success: false,
                    message: "Bạn không có quyền xem ca làm này!"
                });
            }
        }

        res.status(200).json({
            success: true,
            shift
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: "ID ca làm không hợp lệ!"
        });
    }
};

// Admin: tạo ca làm
const createShift = async (req, res) => {
    try {
        const {
            employeeId,
            shiftName,
            date,
            startTime,
            endTime,
            note
        } = req.body;

        if (!employeeId || !shiftName || !date ||
            !startTime || !endTime) {
            return res.status(400).json({
                success: false,
                message: "Vui lòng nhập đầy đủ thông tin ca làm!"
            });
        }

        const employee = await Employee.findById(employeeId);

        if (!employee || employee.status !== "active") {
            return res.status(404).json({
                success: false,
                message: "Nhân viên không tồn tại hoặc đã ngừng hoạt động!"
            });
        }

        const validTime = /^([01]\d|2[0-3]):[0-5]\d$/;

        if (!validTime.test(startTime) || !validTime.test(endTime)) {
            return res.status(400).json({
                success: false,
                message: "Giờ bắt đầu hoặc kết thúc không hợp lệ!"
            });
        }

        if (startTime >= endTime) {
            return res.status(400).json({
                success: false,
                message: "Giờ kết thúc phải sau giờ bắt đầu!"
            });
        }

        const shiftDate = new Date(date);

        if (isNaN(shiftDate.getTime())) {
            return res.status(400).json({
                success: false,
                message: "Ngày làm việc không hợp lệ!"
            });
        }

        const shift = await Shift.create({
            employeeId,
            shiftName,
            date: shiftDate,
            startTime,
            endTime,
            note
        });

        res.status(201).json({
            success: true,
            message: "Tạo ca làm thành công!",
            shift
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Không thể tạo ca làm!",
            error: error.message
        });
    }
};

// Admin: cập nhật ca làm
const updateShift = async (req, res) => {
    try {
        const shift = await Shift.findById(req.params.id);

        if (!shift) {
            return res.status(404).json({
                success: false,
                message: "Không tìm thấy ca làm!"
            });
        }

        const {
            employeeId,
            shiftName,
            date,
            startTime,
            endTime,
            note,
            status
        } = req.body;

        if (employeeId) {
            const employee = await Employee.findById(employeeId);

            if (!employee || employee.status !== "active") {
                return res.status(404).json({
                    success: false,
                    message: "Nhân viên không tồn tại hoặc đã ngừng hoạt động!"
                });
            }
            shift.employeeId = employeeId;
        }

        if (date) {
            const newDate = new Date(date);

            if (isNaN(newDate.getTime())) {
                return res.status(400).json({
                    success: false,
                    message: "Ngày làm việc không hợp lệ!"
                });
            }
            shift.date = newDate;
        }

        const newStart = startTime ?? shift.startTime;
        const newEnd = endTime ?? shift.endTime;
        const validTime = /^([01]\d|2[0-3]):[0-5]\d$/;

        if (!validTime.test(newStart) || !validTime.test(newEnd) ||
            newStart >= newEnd) {
            return res.status(400).json({
                success: false,
                message: "Thời gian ca làm không hợp lệ!"
            });
        }

        if (status && !["scheduled", "completed", "cancelled"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Trạng thái ca làm không hợp lệ!"
            });
        }

        shift.shiftName = shiftName ?? shift.shiftName;
        shift.startTime = newStart;
        shift.endTime = newEnd;
        shift.note = note ?? shift.note;
        shift.status = status ?? shift.status;

        await shift.save();

        res.status(200).json({
            success: true,
            message: "Cập nhật ca làm thành công!",
            shift
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: "Không thể cập nhật ca làm!",
            error: error.message
        });
    }
};

// Admin: hủy ca làm
const deleteShift = async (req, res) => {
    try {
        const shift = await Shift.findById(req.params.id);

        if (!shift) {
            return res.status(404).json({
                success: false,
                message: "Không tìm thấy ca làm!"
            });
        }

        shift.status = "cancelled";
        await shift.save();

        res.status(200).json({
            success: true,
            message: "Đã hủy ca làm thành công!"
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: "Không thể hủy ca làm!"
        });
    }
};

module.exports = {
    getShifts,
    getMyShifts,
    getShiftById,
    createShift,
    updateShift,
    deleteShift
};
