import { Request, Response } from "express";
import httpStatus from "http-status";
import { catchAsync } from "../../utils/catchAsync";
import { attachmentService } from "./attachments.service";
import { sendResponse } from "../../utils/sendResponse";

const uploadAttachment = catchAsync(async (req: Request, res: Response) => {
	const result = await attachmentService.uploadAttachmentInDB(
		req.params.id as string,
		req.user!,
		req.file,
	);

	sendResponse(res, {
		success: true,
		statusCode: httpStatus.CREATED,
		message: "Attachment uploaded successfully",
		data: result,
	});
});

const deleteAttachment = catchAsync(async (req: Request, res: Response) => {
	const result = await attachmentService.deleteAttachmentInDB(
		req.params.id as string,
		req.params.attachmentId as string,
		req.user!,
	);

	sendResponse(res, {
		success: true,
		statusCode: httpStatus.OK,
		message: "Attachment deleted successfully",
		data: result,
	});
});

export const attachmentController = {
    uploadAttachment,
    deleteAttachment
}