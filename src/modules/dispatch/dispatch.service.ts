import { RequestStatus, UserRole } from "../../../prisma/generated/prisma/enums";
import { checkTransition } from "../../common/statusTransitions";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../utils/appError";
import { writeAuditLog } from "../../utils/writeAuditLog";
import { IReviewPayload } from "./dispatch.interface";

const dispatchSelect = {
	id: true,
	title: true,
	status: true,
	rejectReason: true,
	category: { select: { id: true, name: true } },
	assignments: {
		where: { isActive: true },
		select: {
			id: true,
			scheduledStart: true,
			scheduledEnd: true,
			technician: {
				select: { id: true, user: { select: { name: true, phone: true } } },
			},
		},
	},
};

const findRequest = async (id: string) => {
	const request = await prisma.serviceRequest.findFirst({
		where: { id, deletedAt: null },
		include: { category: { select: { requiredSkillId: true } } },
	});

	if (!request) {
		throw new AppError(404, "Request not found", []);
	}

	return request;
};


const reviewRequestInDB = async (
	id: string,
	adminId: string,
	payload: IReviewPayload,
) => {
	const request = await findRequest(id);

	const newStatus =
		payload.action === "APPROVE"
			? RequestStatus.APPROVED
			: RequestStatus.REJECTED;

	checkTransition(request.status, newStatus, UserRole.ADMIN);

	const result = await prisma.$transaction(async (tx) => {
		const updated = await tx.serviceRequest.updateMany({
			where: { id, status: request.status },
			data: {
				status: newStatus,
				rejectReason: payload.action === "REJECT" ? payload.reason : null,
			},
		});

		if (updated.count === 0) {
			throw new AppError(409, "Request status changed, please try again", []);
		}

		await writeAuditLog(
			{
				actorId: adminId,
				action:
					payload.action === "APPROVE" ? "REQUEST_APPROVED" : "REQUEST_REJECTED",
				entityType: "ServiceRequest",
				entityId: id,
				before: { status: request.status },
				after: { status: newStatus, reason: payload.reason ?? null },
			},
			tx,
		);

		return tx.serviceRequest.findUniqueOrThrow({
			where: { id },
			select: dispatchSelect,
		});
	});

	return result;
};

export const dispatchService = {
    reviewRequestInDB
}
