import { Request, Response } from "express";
import httpStatus from "http-status";
import { catchAsync } from "../../utils/catchAsync";
import { invoiceService } from "./invoices.service";
import { sendResponse } from "../../utils/sendResponse";

const setInvoiceItems = catchAsync(async (req: Request, res: Response) => {
	const result = await invoiceService.setInvoiceItemsInDB(
		req.params.id as string,
		req.user!.id,
		req.body,
	);

	sendResponse(res, {
		success: true,
		statusCode: httpStatus.OK,
		message: "Invoice items saved successfully",
		data: result,
	});
});

export const invoiceController = {
    setInvoiceItems
}