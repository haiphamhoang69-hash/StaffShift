
const Attendance = require("../models/Attendance");
const Employee = require("../models/Employee");
const Shift = require("../models/Shift");

const TIME_ZONE = "Asia/Ho_Chi_Minh";

// Lấy ngày và giờ hiện tại theo múi giờ Việt Nam
const getVietnamDateTime = () => {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: TIME_ZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
    }).formatToParts(new Date());

    const values = {};

    parts.forEach(part => {
        values[part.type] = part.value;
    });

    return {
        date: `${values.year}-${values.month}-${values.day}`,
        minutes: Number(values.hour) * 60 + Number(values.minute)
    };
};

// Nhân viên chấm công vào ca
const checkIn = async (req, res) => {
    try {
        const { shiftId, latitude, longitude } = req.body || {};

        if (!shiftId || latitude == null || longitude == null) {
            return res.status(400).json({
                success: false,
                message: "Vui lòng cung cấp ca làm và vị trí GPS!"
            });
        }

        if (
            !Number.isFinite(Number(latitude)) ||
            !Number.isFinite(Number(longitude)) ||
            Number(latitude) < -90 ||
            Number(latitude) > 90 ||
            Number(longitude) < -180 ||
            Number(longitude) > 180
        ) {
            return res.status(400).json({
                success: false,
                message: "Tọa độ GPS không hợp lệ!"
            });
        }

        const employee = await Employee.findOne({
            userId: req.user.id,
            status: "active"
        });

        if (!employee) {
            return res.status(404).json({
                success: false,
                message: "Không tìm thấy hồ sơ nhân viên!"
            });
        }

        const shift = await Shift.findById(shiftId);

        if (!shift || shift.status !== "scheduled") {
            return res.status(404).json({
                success: false,
                message: "Ca làm không tồn tại hoặc không còn hiệu lực!"
            });
        }

        if (shift.employeeId.toString() !== employee._id.toString()) {
            return res.status(403).json({
                success: false,
                message: "Bạn không được chấm công ca của người khác!"
            });
        }

        // Kiểm tra ngày làm việc theo giờ Việt Nam
        const today = getVietnamDateTime();
        const shiftDate = shift.date.toISOString().slice(0, 10);

        if (today.date !== shiftDate) {
            return res.status(400).json({
                success: false,
                message: `Chỉ được chấm công đúng ngày làm việc: ${shiftDate}!`
            });
        }

        const [startHour, startMinute] = shift.startTime
            .split(":")
            .map(Number);

        const [endHour, endMinute] = shift.endTime
            .split(":")
            .map(Number);

        const startMinutes = startHour * 60 + startMinute;
        const endMinutes = endHour * 60 + endMinute;

        if (today.minutes > endMinutes) {
            return res.status(400).json({
                success: false,
                message: "Ca làm đã kết thúc, không thể chấm công vào ca!"
            });
        }

        const existing = await Attendance.findOne({
            shiftId: shift._id
        });

        if (existing) {
            return res.status(409).json({
                success: false,
                message: "Ca làm này đã được chấm công!"
            });
        }

        const now = new Date();

        // Trễ hơn giờ bắt đầu 5 phút thì tính là đi trễ
        const lateLimit = startMinutes + 5;

        const attendance = await Attendance.create({
            employeeId: employee._id,
            shiftId: shift._id,
            checkIn: {
                time: now,
                latitude: Number(latitude),
                longitude: Number(longitude)
            },
            status: today.minutes > lateLimit ? "late" : "present"
        });

        res.status(201).json({
            success: true,
            message: "Chấm công vào ca thành công!",
            attendance
        });

    } catch (error) {
        console.error("CHECK IN ERROR:", error);

        res.status(500).json({
            success: false,
            message: "Không thể chấm công!",
            error: error.message
        });
    }
};

// Nhân viên chấm công kết thúc ca
const checkOut = async (req, res) => {
    try {
        const { latitude, longitude } = req.body || {};

        if (latitude == null || longitude == null) {
            return res.status(400).json({
                success: false,
                message: "Vui lòng cung cấp vị trí GPS!"
            });
        }

        if (
            !Number.isFinite(Number(latitude)) ||
            !Number.isFinite(Number(longitude)) ||
            Number(latitude) < -90 ||
            Number(latitude) > 90 ||
            Number(longitude) < -180 ||
            Number(longitude) > 180
        ) {
            return res.status(400).json({
                success: false,
                message: "Tọa độ GPS không hợp lệ!"
            });
        }

        const employee = await Employee.findOne({
            userId: req.user.id,
            status: "active"
        });

        if (!employee) {
            return res.status(404).json({
                success: false,
                message: "Không tìm thấy hồ sơ nhân viên!"
            });
        }

        const attendance = await Attendance.findOne({
            _id: req.params.id,
            employeeId: employee._id
        });

        if (!attendance) {
            return res.status(404).json({
                success: false,
                message: "Không tìm thấy lượt chấm công!"
            });
        }

        if (!attendance.checkIn?.time) {
            return res.status(400).json({
                success: false,
                message: "Bạn chưa chấm công vào ca!"
            });
        }

        if (attendance.checkOut?.time) {
            return res.status(409).json({
                success: false,
                message: "Bạn đã chấm công kết thúc ca!"
            });
        }

        attendance.checkOut = {
            time: new Date(),
            latitude: Number(latitude),
            longitude: Number(longitude)
        };

        await attendance.save();

        res.status(200).json({
            success: true,
            message: "Chấm công kết thúc ca thành công!",
            attendance
        });

    } catch (error) {
        console.error("CHECK OUT ERROR:", error);

        res.status(500).json({
            success: false,
            message: "Không thể chấm công kết thúc ca!",
            error: error.message
        });
    }
};

// Admin xem danh sách chấm công
const getAttendances = async (req, res) => {
    try {
        const { date, employeeId, status } = req.query;
        const filter = {};

        if (employeeId) filter.employeeId = employeeId;
        if (status) filter.status = status;

        if (date) {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
                return res.status(400).json({
                    success: false,
                    message: "Ngày không hợp lệ!"
                });
            }

            const start = new Date(`${date}T00:00:00.000Z`);
            const end = new Date(`${date}T23:59:59.999Z`);

            filter.createdAt = {
                $gte: start,
                $lte: end
            };
        }

        const attendances = await Attendance.find(filter)
            .populate("employeeId", "fullName phone")
            .populate("shiftId", "shiftName date startTime endTime")
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            total: attendances.length,
            attendances
        });

    } catch (error) {
        console.error("GET ATTENDANCES ERROR:", error);

        res.status(500).json({
            success: false,
            message: "Không thể lấy danh sách chấm công!"
        });
    }
};

// Nhân viên xem lịch sử chấm công của mình
const getMyAttendances = async (req, res) => {
    try {
        const employee = await Employee.findOne({
            userId: req.user.id,
            status: "active"
        });

        if (!employee) {
            return res.status(404).json({
                success: false,
                message: "Không tìm thấy hồ sơ nhân viên!"
            });
        }

        const attendances = await Attendance.find({
            employeeId: employee._id
        })
            .populate("shiftId", "shiftName date startTime endTime")
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            total: attendances.length,
            attendances
        });

    } catch (error) {
        console.error("GET MY ATTENDANCES ERROR:", error);

        res.status(500).json({
            success: false,
            message: "Không thể lấy lịch sử chấm công!"
        });
    }
};

module.exports = {
    checkIn,
    checkOut,
    getAttendances,
    getMyAttendances
};
