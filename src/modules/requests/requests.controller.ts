import { Request, Response } from "express";
import { catchAsync } from "../../utils/catchAsync";
import { requestService } from "./requests.service";
import { sendResponse } from "../../utils/sendResponse";
import httpStatus from "http-status";
import { IRequestQuery } from "./requests.interface";

const createRequest = catchAsync(async (req: Request, res: Response) => {
	const result = await requestService.createRequestInDB(req.user!.id, req.body);

	sendResponse(res, {
		success: true,
		statusCode: httpStatus.CREATED,
		message: "Request created successfully",
		data: result,
	});
});

const getAllRequests = catchAsync(async (req: Request, res: Response) => {
	const result = await requestService.getAllRequestsFromDB(
		req.user!,
		req.query as IRequestQuery,
	);

	sendResponse(res, {
		success: true,
		statusCode: httpStatus.OK,
		message: "Requests retrieved successfully",
		data: result.data,
		meta: result.meta,
	});
});

const getRequestById = catchAsync(async (req: Request, res: Response) => {
	const result = await requestService.getRequestByIdFromDB(
		req.params.id as string,
		req.user!,
	);

	sendResponse(res, {
		success: true,
		statusCode: httpStatus.OK,
		message: "Request retrieved successfully",
		data: result,
	});
});

const updateRequest = catchAsync(async (req: Request, res: Response) => {
	const result = await requestService.updateRequestInDB(
		req.params.id as string,
		req.user!.id,
		req.body,
	);

	sendResponse(res, {
		success: true,
		statusCode: httpStatus.OK,
		message: "Request updated successfully",
		data: result,
	});
});

const deleteRequest = catchAsync(async (req: Request, res: Response) => {
	const result = await requestService.deleteRequestInDB(
		req.params.id as string,
		req.user!,
	);

	sendResponse(res, {
		success: true,
		statusCode: httpStatus.OK,
		message: "Request deleted successfully",
		data: result,
	});
});

const cancelRequest = catchAsync(async (req: Request, res: Response) => {
	const result = await requestService.cancelRequestInDB(
		req.params.id as string,
		req.user!,
		req.body?.reason,
	);

	sendResponse(res, {
		success: true,
		statusCode: httpStatus.OK,
		message: "Request cancelled successfully",
		data: result,
	});
});

export const requestController = {
    createRequest,
    getAllRequests,
    getRequestById,
    updateRequest,
    deleteRequest,
    cancelRequest
}