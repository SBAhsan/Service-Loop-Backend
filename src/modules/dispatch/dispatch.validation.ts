import z from "zod";
import { nonEmptyString } from "../../common/validationHelpers";

const idParam = z.object({ id: z.uuid("Invalid request id") });

const isoDate = z.iso.datetime({ offset: true });

const timeWindow = {
	scheduledStart: isoDate,
	scheduledEnd: isoDate,
};

const checkWindow = (body: { scheduledStart: string; scheduledEnd: string }) =>
	new Date(body.scheduledEnd) > new Date(body.scheduledStart);

export const reviewRequestSchema = z.object({
	params: idParam,
	body: z
		.strictObject({
			action: z.enum(["APPROVE", "REJECT"]),
			reason: nonEmptyString.optional(),
		})
		.refine((body) => body.action !== "REJECT" || body.reason, {
			message: "A reason is required when rejecting",
			path: ["reason"],
		}),
});

export const assignRequestSchema = z.object({
	params: idParam,
	body: z
		.strictObject({
			technicianId: z.uuid("Invalid technician id"),
			...timeWindow,
		})
		.refine(checkWindow, {
			message: "scheduledEnd must be after scheduledStart",
			path: ["scheduledEnd"],
		})
		.refine((body) => new Date(body.scheduledStart) > new Date(), {
			message: "scheduledStart must be in the future",
			path: ["scheduledStart"],
		}),
});

export const rescheduleRequestSchema = z.object({
	params: idParam,
	body: z
		.strictObject(timeWindow)
		.refine(checkWindow, {
			message: "scheduledEnd must be after scheduledStart",
			path: ["scheduledEnd"],
		})
		.refine((body) => new Date(body.scheduledStart) > new Date(), {
			message: "scheduledStart must be in the future",
			path: ["scheduledStart"],
		}),
});