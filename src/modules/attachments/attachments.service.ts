import { Prisma, RequestStatus, UserRole } from "../../../prisma/generated/prisma/client";
import { deleteImageFromCloudinary, uploadImageToCloudinary } from "../../lib/cloudinary";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../utils/appError";
import { writeAuditLog } from "../../utils/writeAuditLog";
import { IAttachmentUser } from "./attachments.interface";

const MAX_ATTACHMENTS = 10;

const getAccessFilter = (
	user: IAttachmentUser,
): Prisma.ServiceRequestWhereInput => {
	if (user.role === UserRole.CUSTOMER) {
		return { customer: { userId: user.id } };
	}

	if (user.role === UserRole.TECHNICIAN) {
		return {
			assignments: {
				some: { isActive: true, technician: { userId: user.id } },
			},
		};
	}

	return {};
};

const findAccessibleRequest = async (
	requestId: string,
	user: IAttachmentUser,
) => {
	const request = await prisma.serviceRequest.findFirst({
		where: { id: requestId, deletedAt: null, ...getAccessFilter(user) },
		select: { id: true, status: true },
	});

	if (!request) {
		throw new AppError(404, "Request not found", []);
	}

	return request;
};

const uploadAttachmentInDB = async (
	requestId: string,
	user: IAttachmentUser,
	file?: Express.Multer.File,
) => {
	if (!file) {
		throw new AppError(
			400,
			"Image file is required. Send it in the 'image' field",
			[],
		);
	}

	const request = await findAccessibleRequest(requestId, user);

	const blockedStatuses: RequestStatus[] = [
		RequestStatus.CANCELLED,
		RequestStatus.REJECTED,
	];

	if (blockedStatuses.includes(request.status)) {
		throw new AppError(
			409,
			"Files cannot be added to a cancelled or rejected request",
			[],
		);
	}

	const count = await prisma.attachment.count({ where: { requestId } });

	if (count >= MAX_ATTACHMENTS) {
		throw new AppError(
			409,
			`A request can have at most ${MAX_ATTACHMENTS} attachments`,
			[],
		);
	}

	let uploaded: { url: string; publicId: string };

	try {
		uploaded = await uploadImageToCloudinary(
			file.buffer,
			`service-loop/requests/${requestId}`,
		);
	} catch (error) {
		console.error("Cloudinary upload failed", error);
		throw new AppError(502, "Image upload failed. Please try again", []);
	}

	try {
		const result = await prisma.$transaction(async (tx) => {
			const attachment = await tx.attachment.create({
				data: {
					requestId,
					uploadedById: user.id,
					url: uploaded.url,
					publicId: uploaded.publicId,
				},
				select: { id: true, url: true, createdAt: true },
			});

			await writeAuditLog(
				{
					actorId: user.id,
					action: "ATTACHMENT_ADDED",
					entityType: "ServiceRequest",
					entityId: requestId,
					after: { attachmentId: attachment.id },
				},
				tx,
			);

			return attachment;
		});

		return result;
	} catch (error) {
		await deleteImageFromCloudinary(uploaded.publicId).catch(() => {});
		throw error;
	}
};

const deleteAttachmentInDB = async (
	requestId: string,
	attachmentId: string,
	user: IAttachmentUser,
) => {
	await findAccessibleRequest(requestId, user);

	const attachment = await prisma.attachment.findFirst({
		where: { id: attachmentId, requestId },
	});

	if (!attachment) {
		throw new AppError(404, "Attachment not found", []);
	}

	if (user.role !== UserRole.ADMIN && attachment.uploadedById !== user.id) {
		throw new AppError(403, "You can only delete files you uploaded", []);
	}

	await prisma.$transaction(async (tx) => {
		await tx.attachment.delete({ where: { id: attachmentId } });

		await writeAuditLog(
			{
				actorId: user.id,
				action: "ATTACHMENT_DELETED",
				entityType: "ServiceRequest",
				entityId: requestId,
				before: { attachmentId, url: attachment.url },
			},
			tx,
		);
	});

	try {
		await deleteImageFromCloudinary(attachment.publicId);
	} catch (error) {
		console.error("Cloudinary delete failed", attachment.publicId, error);
	}

	return null;
};

export const attachmentService = {
    uploadAttachmentInDB,
    deleteAttachmentInDB
}