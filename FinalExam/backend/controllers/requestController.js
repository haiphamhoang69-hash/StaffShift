
const ShiftRequest = require("../models/ShiftRequest");
const Employee = require("../models/Employee");
const Shift = require("../models/Shift");

// Nhân viên gửi yêu cầu đổi ca hoặc xin nghỉ
const createRequest = async (req, res) => {
    try {
        const {
            requestType,
            shiftId,
            targetEmployeeId,
            reason
        } = req.body;

        if (!["swap", "leave"].includes(requestType)) {
            return res.status(400).json({
                success: false,
                message: "Loại yêu cầu không hợp lệ!"
            });
        }

        if (!shiftId || !reason || !reason.trim()) {
            return res.status(400).json({
                success: false,
                message: "Vui lòng chọn ca làm và nhập lý do!"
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
                message: "Bạn không có quyền gửi yêu cầu cho ca này!"
            });
        }

        if (requestType === "swap") {
            if (!targetEmployeeId) {
                return res.status(400).json({
                    success: false,
                    message: "Vui lòng chọn nhân viên muốn đổi ca!"
                });
            }

            if (targetEmployeeId === employee._id.toString()) {
                return res.status(400).json({
                    success: false,
                    message: "Không thể đổi ca với chính mình!"
                });
            }

            const targetEmployee = await Employee.findById(targetEmployeeId);

            if (!targetEmployee || targetEmployee.status !== "active") {
                return res.status(404).json({
                    success: false,
                    message: "Nhân viên được chọn không hợp lệ!"
                });
            }
        }

        const request = await ShiftRequest.create({
            employeeId: employee._id,
            requestType,
            shiftId,
            targetEmployeeId: requestType === "swap"
                ? targetEmployeeId
                : undefined,
            reason,
            status: "pending"
        });

        res.status(201).json({
            success: true,
            message: "Gửi yêu cầu thành công!",
            request
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Không thể gửi yêu cầu!",
            error: error.message
        });
    }
};

// Nhân viên xem yêu cầu của mình
const getMyRequests = async (req, res) => {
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

        const requests = await ShiftRequest.find({
            employeeId: employee._id
        })
            .populate("shiftId")
            .populate("targetEmployeeId", "fullName")
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            total: requests.length,
            requests
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Không thể lấy yêu cầu!"
        });
    }
};

// Admin xem tất cả yêu cầu
const getAllRequests = async (req, res) => {
    try {
        const { status, requestType } = req.query;
        const filter = {};

        if (status) filter.status = status;
        if (requestType) filter.requestType = requestType;

        const requests = await ShiftRequest.find(filter)
            .populate("employeeId", "fullName phone")
            .populate("shiftId")
            .populate("targetEmployeeId", "fullName")
            .sort({ createdAt: -1 });

        res.status(200).json({
            success: true,
            total: requests.length,
            requests
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Không thể lấy danh sách yêu cầu!"
        });
    }
};

// Admin duyệt yêu cầu
const approveRequest = async (req, res) => {
    try {
        const request = await ShiftRequest.findById(req.params.id);

        if (!request) {
            return res.status(404).json({
                success: false,
                message: "Không tìm thấy yêu cầu!"
            });
        }

        if (request.status !== "pending") {
            return res.status(409).json({
                success: false,
                message: "Yêu cầu này đã được xử lý!"
            });
        }

        if (request.requestType === "swap") {
            const shift = await Shift.findById(request.shiftId);

            if (!shift || shift.status !== "scheduled") {
                return res.status(409).json({
                    success: false,
                    message: "Ca làm không còn hợp lệ để đổi!"
                });
            }

            shift.employeeId = request.targetEmployeeId;
            await shift.save();
        }

        request.status = "approved";
        request.adminNote = req.body.adminNote || "";
        await request.save();

        res.status(200).json({
            success: true,
            message: "Đã duyệt yêu cầu!",
            request
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Không thể duyệt yêu cầu!"
        });
    }
};

// Admin từ chối yêu cầu
const rejectRequest = async (req, res) => {
    try {
        const request = await ShiftRequest.findById(req.params.id);

        if (!request) {
            return res.status(404).json({
                success: false,
                message: "Không tìm thấy yêu cầu!"
            });
        }

        if (request.status !== "pending") {
            return res.status(409).json({
                success: false,
                message: "Yêu cầu này đã được xử lý!"
            });
        }

        request.status = "rejected";
        request.adminNote = req.body.adminNote || "";
        await request.save();

        res.status(200).json({
            success: true,
            message: "Đã từ chối yêu cầu!",
            request
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Không thể từ chối yêu cầu!"
        });
    }
};

// Nhân viên hủy yêu cầu đang chờ
const cancelRequest = async (req, res) => {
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

        const request = await ShiftRequest.findOne({
            _id: req.params.id,
            employeeId: employee._id
        });

        if (!request) {
            return res.status(404).json({
                success: false,
                message: "Không tìm thấy yêu cầu!"
            });
        }

        if (request.status !== "pending") {
            return res.status(409).json({
                success: false,
                message: "Chỉ được hủy yêu cầu đang chờ!"
            });
        }

        request.status = "cancelled";
        await request.save();

        res.status(200).json({
            success: true,
            message: "Đã hủy yêu cầu!"
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Không thể hủy yêu cầu!"
        });
    }
};

module.exports = {
    createRequest,
    getMyRequests,
    getAllRequests,
    approveRequest,
    rejectRequest,
    cancelRequest
};
