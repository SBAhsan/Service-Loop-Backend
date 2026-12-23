import { Request, Response } from "express";
import httpStatus from "http-status";
import { catchAsync } from "../../utils/catchAsync";
import { invoiceService } from "./invoices.service";
import { sendResponse } from "../../utils/sendResponse";
import { IInvoiceQuery } from "./invoices.interface";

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

const getAllInvoices = catchAsync(async (req: Request, res: Response) => {
	const result = await invoiceService.getAllInvoicesFromDB(
		req.user!,
		req.query as IInvoiceQuery,
	);

	sendResponse(res, {
		success: true,
		statusCode: httpStatus.OK,
		message: "Invoices retrieved successfully",
		data: result.data,
		meta: result.meta,
	});
});

const getInvoiceById = catchAsync(async (req: Request, res: Response) => {
	const result = await invoiceService.getInvoiceByIdFromDB(
		req.params.id as string,
		req.user!,
	);

	sendResponse(res, {
		success: true,
		statusCode: httpStatus.OK,
		message: "Invoice retrieved successfully",
		data: result,
	});
});

export const invoiceController = {
    setInvoiceItems,
    getAllInvoices,
    getInvoiceById
}