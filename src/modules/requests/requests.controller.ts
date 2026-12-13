import { Request, Response } from "express";
import { catchAsync } from "../../utils/catchAsync";
import { requestService } from "./requests.service";
import { sendResponse } from "../../utils/sendResponse";
import httpStatus from "http-status";

const createRequest = catchAsync(async (req: Request, res: Response) => {
	const result = await requestService.createRequestInDB(req.user!.id, req.body);

	sendResponse(res, {
		success: true,
		statusCode: httpStatus.CREATED,
		message: "Request created successfully",
		data: result,
	});
});

export const requestController = {
    createRequest
}