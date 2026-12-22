import z from "zod";

export const uploadAttachmentSchema = z.object({
	params: z.object({ id: z.uuid("Invalid request id") }),
});

export const deleteAttachmentSchema = z.object({
	params: z.object({
		id: z.uuid("Invalid request id"),
		attachmentId: z.uuid("Invalid attachment id"),
	}),
});