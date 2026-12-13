import z from "zod";
import { nonEmptyString } from "../../common/validationHelpers";
import { RequestStatus } from "../../../prisma/generated/prisma/enums";

const dateString = z
	.string()
	.refine((value) => !Number.isNaN(Date.parse(value)), "Invalid date");

const futureDate = dateString.refine(
	(value) => new Date(value) > new Date(),
	"Preferred date must be in the future",
);

const idParam = z.object({ id: z.uuid("Invalid request id") });

export const createRequestSchema = z.object({
	body: z.strictObject({
		title: nonEmptyString,
		description: nonEmptyString,
		address: nonEmptyString,
		categoryId: z.uuid("Invalid category id"),
		preferredDate: futureDate.optional(),
	}),
});

export const updateRequestSchema = z.object({
	params: idParam,
	body: z
		.strictObject({
			title: nonEmptyString.optional(),
			description: nonEmptyString.optional(),
			address: nonEmptyString.optional(),
			categoryId: z.uuid("Invalid category id").optional(),
			preferredDate: futureDate.optional(),
		})
		.refine((body) => Object.keys(body).length > 0, {
			message: "Provide at least one field to update",
		}),
});

export const requestIdSchema = z.object({
	params: idParam,
});

export const cancelRequestSchema = z.object({
	params: idParam,
	body: z.strictObject({ reason: nonEmptyString.optional() }).optional(),
});

export const listRequestsSchema = z.object({
	query: z.object({
		page: z.string().regex(/^\d+$/, "page must be a number").optional(),
		limit: z.string().regex(/^\d+$/, "limit must be a number").optional(),
		status: z.enum(RequestStatus).optional(),
		categoryId: z.uuid("Invalid category id").optional(),
		fromDate: dateString.optional(),
		toDate: dateString.optional(),
		q: z.string().trim().min(1).optional(),
		sortBy: z.enum(["createdAt", "preferredDate", "status"]).optional(),
		sortOrder: z.enum(["asc", "desc"]).optional(),
	}),
});