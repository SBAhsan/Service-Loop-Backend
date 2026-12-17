import { Request, Response } from "express";
import httpStatus from "http-status";
import { catchAsync } from "../../utils/catchAsync";
import { dispatchService } from "./dispatch.service";
import { sendResponse } from "../../utils/sendResponse";

const reviewRequest = catchAsync(async (req: Request, res: Response) => {
	const result = await dispatchService.reviewRequestInDB(
		req.params.id as string,
		req.user!.id,
		req.body,
	);

	sendResponse(res, {
		success: true,
		statusCode: httpStatus.OK,
		message:
			req.body.action === "APPROVE"
				? "Request approved successfully"
				: "Request rejected successfully",
		data: result,
	});
});

const assignTechnician = catchAsync(async (req: Request, res: Response) => {
	const result = await dispatchService.assignTechnicianInDB(
		req.params.id as string,
		req.user!.id,
		req.body,
	);

	sendResponse(res, {
		success: true,
		statusCode: httpStatus.OK,
		message: "Technician assigned and visit scheduled successfully",
		data: result,
	});
});

const rescheduleRequest = catchAsync(async (req: Request, res: Response) => {
	const result = await dispatchService.rescheduleRequestInDB(
		req.params.id as string,
		req.user!.id,
		req.body,
	);

	sendResponse(res, {
		success: true,
		statusCode: httpStatus.OK,
		message: "Visit rescheduled successfully",
		data: result,
	});
});

export const dispatchController = {
    reviewRequest,
    assignTechnician,
    rescheduleRequest
}