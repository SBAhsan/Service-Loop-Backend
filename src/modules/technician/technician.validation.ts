import z from "zod";
import { nonEmptyString } from "../../common/validationHelpers";
import { RequestStatus } from "../../../prisma/generated/prisma/enums";

const idParam = z.object({ id: z.uuid("Invalid request id") });

export const listJobsSchema = z.object({
	query: z.object({
		page: z.string().regex(/^\d+$/, "page must be a number").optional(),
		limit: z.string().regex(/^\d+$/, "limit must be a number").optional(),
		status: z.enum(RequestStatus).optional(),
	}),
});

export const updateJobStatusSchema = z.object({
	params: idParam,
	body: z.strictObject({
		status: z.enum(["ARRIVED", "IN_PROGRESS", "COMPLETED"]),
	}),
});

export const submitReportSchema = z.object({
	params: idParam,
	body: z.strictObject({
		summary: nonEmptyString,
		partsUsed: nonEmptyString.optional(),
	}),
});