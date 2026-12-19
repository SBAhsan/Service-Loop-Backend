import { Request, Response } from "express";
import httpStatus from "http-status";
import { catchAsync } from "../../utils/catchAsync";
import { technicianService } from "./technician.service";
import { IJobQuery } from "./technician.interface";
import { sendResponse } from "../../utils/sendResponse";

const getMyJobs = catchAsync(async (req: Request, res: Response) => {
	const result = await technicianService.getMyJobsFromDB(
		req.user!.id,
		req.query as IJobQuery,
	);

	sendResponse(res, {
		success: true,
		statusCode: httpStatus.OK,
		message: "Jobs retrieved successfully",
		data: result.data,
		meta: result.meta,
	});
});

const updateJobStatus = catchAsync(async (req: Request, res: Response) => {
	const result = await technicianService.updateJobStatusInDB(
		req.params.id as string,
		req.user!.id,
		req.body,
	);

	sendResponse(res, {
		success: true,
		statusCode: httpStatus.OK,
		message: "Job status updated successfully",
		data: result,
	});
});

const submitReport = catchAsync(async (req: Request, res: Response) => {
	const result = await technicianService.submitReportInDB(
		req.params.id as string,
		req.user!.id,
		req.body,
	);

	sendResponse(res, {
		success: true,
		statusCode: httpStatus.CREATED,
		message: "Service report submitted successfully",
		data: result,
	});
});


export const technicianController = {
    getMyJobs,
    updateJobStatus,
    submitReport
}