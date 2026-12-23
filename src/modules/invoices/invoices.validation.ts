import z from "zod";
import { nonEmptyString } from "../../common/validationHelpers";
import { InvoiceStatus } from "../../../prisma/generated/prisma/enums";

const twoDecimals = (value: number) =>
	Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;

const invoiceItemSchema = z.strictObject({
	description: nonEmptyString,
	quantity: z.number().int().min(1).max(100),
	unitPrice: z
		.number()
		.positive()
		.max(40000)
		.refine(twoDecimals, "Price can have at most 2 decimal places"),
});

export const setInvoiceItemsSchema = z.object({
	params: z.object({ id: z.uuid("Invalid request id") }),
	body: z.strictObject({
		items: z.array(invoiceItemSchema).min(1).max(20),
		taxPercent: z.number().min(0).max(100).optional(),
	}),
});

export const invoiceIdSchema = z.object({
	params: z.object({ id: z.uuid("Invalid invoice id") }),
});

export const listInvoicesSchema = z.object({
	query: z.object({
		page: z.string().regex(/^\d+$/, "page must be a number").optional(),
		limit: z.string().regex(/^\d+$/, "limit must be a number").optional(),
		status: z.enum(InvoiceStatus).optional(),
		q: z.string().trim().min(1).optional(),
	}),
});