import { RequestStatus, UserRole } from "../../../prisma/generated/prisma/enums";
import { checkTransition } from "../../common/statusTransitions";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../utils/appError";
import { isOverlapError } from "../../utils/dbErrors";
import { writeAuditLog } from "../../utils/writeAuditLog";
import { IAssignPayload, IReschedulePayload, IReviewPayload } from "./dispatch.interface";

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


const assignTechnicianInDB = async (
	id: string,
	adminId: string,
	payload: IAssignPayload,
) => {
	const { technicianId } = payload;
	const start = new Date(payload.scheduledStart);
	const end = new Date(payload.scheduledEnd);

	const request = await findRequest(id);

	const assignableStatuses: RequestStatus[] = [
		RequestStatus.APPROVED,
		RequestStatus.ASSIGNED,
		RequestStatus.SCHEDULED,
	];

	if (!assignableStatuses.includes(request.status)) {
		throw new AppError(
			409,
			`Cannot assign a technician to a ${request.status} request`,
			[],
		);
	}

	if (request.status === RequestStatus.APPROVED) {
		checkTransition(RequestStatus.APPROVED, RequestStatus.ASSIGNED, UserRole.ADMIN);
		checkTransition(RequestStatus.ASSIGNED, RequestStatus.SCHEDULED, UserRole.ADMIN);
	}

	const technician = await prisma.technicianProfile.findFirst({
		where: {
			id: technicianId,
			user: { deletedAt: null, status: "ACTIVE" },
		},
	});

	if (!technician) {
		throw new AppError(404, "Technician not found or not active", []);
	}

	if (!technician.isAvailable) {
		throw new AppError(409, "Technician is marked unavailable", []);
	}

	const requiredSkillId = request.category.requiredSkillId;

	if (requiredSkillId) {
		const hasSkill = await prisma.technicianSkill.findFirst({
			where: {
				technicianId,
				skillId: requiredSkillId,
				skill: { deletedAt: null },
			},
		});

		if (!hasSkill) {
			throw new AppError(
				400,
				"Technician does not have the skill required for this category",
				[],
			);
		}
	}

	try {
		const result = await prisma.$transaction(async (tx) => {
			const overlapping = await tx.assignment.findFirst({
				where: {
					technicianId,
					isActive: true,
					requestId: { not: id },
					scheduledStart: { lt: end },
					scheduledEnd: { gt: start },
				},
				select: { scheduledStart: true, scheduledEnd: true },
			});

			if (overlapping) {
				throw new AppError(409, "Technician already has a job in this time window", [
					{
						scheduledStart: overlapping.scheduledStart,
						scheduledEnd: overlapping.scheduledEnd,
					},
				]);
			}

			const previous = await tx.assignment.findFirst({
				where: { requestId: id, isActive: true },
			});

			await tx.assignment.updateMany({
				where: { requestId: id, isActive: true },
				data: { isActive: false },
			});

			const assignment = await tx.assignment.create({
				data: {
					requestId: id,
					technicianId,
					assignedById: adminId,
					scheduledStart: start,
					scheduledEnd: end,
				},
				select: { id: true },
			});

			const updated = await tx.serviceRequest.updateMany({
				where: { id, status: request.status },
				data: { status: RequestStatus.SCHEDULED },
			});

			if (updated.count === 0) {
				throw new AppError(409, "Request status changed, please try again", []);
			}

			await writeAuditLog(
				{
					actorId: adminId,
					action: "REQUEST_ASSIGNED",
					entityType: "ServiceRequest",
					entityId: id,
					before: {
						status: request.status,
						technicianId: previous?.technicianId ?? null,
						scheduledStart: previous?.scheduledStart.toISOString() ?? null,
						scheduledEnd: previous?.scheduledEnd.toISOString() ?? null,
					},
					after: {
						status: RequestStatus.SCHEDULED,
						assignmentId: assignment.id,
						technicianId,
						scheduledStart: start.toISOString(),
						scheduledEnd: end.toISOString(),
					},
				},
				tx,
			);

			return tx.serviceRequest.findUniqueOrThrow({
				where: { id },
				select: dispatchSelect,
			});
		});

		return result;
	} catch (error) {
		if (isOverlapError(error)) {
			throw new AppError(409, "Technician already has a job in this time window", []);
		}

		throw error;
	}
};

const rescheduleRequestInDB = async (
	id: string,
	adminId: string,
	payload: IReschedulePayload,
) => {
	const start = new Date(payload.scheduledStart);
	const end = new Date(payload.scheduledEnd);

	const request = await findRequest(id);

	const reschedulableStatuses: RequestStatus[] = [
		RequestStatus.ASSIGNED,
		RequestStatus.SCHEDULED,
	];

	if (!reschedulableStatuses.includes(request.status)) {
		throw new AppError(
			409,
			"Only assigned or scheduled requests can be rescheduled",
			[],
		);
	}

	const assignment = await prisma.assignment.findFirst({
		where: { requestId: id, isActive: true },
	});

	if (!assignment) {
		throw new AppError(404, "No active assignment found for this request", []);
	}

	try {
		const result = await prisma.$transaction(async (tx) => {
			const overlapping = await tx.assignment.findFirst({
				where: {
					technicianId: assignment.technicianId,
					isActive: true,
					id: { not: assignment.id },
					scheduledStart: { lt: end },
					scheduledEnd: { gt: start },
				},
				select: { scheduledStart: true, scheduledEnd: true },
			});

			if (overlapping) {
				throw new AppError(409, "Technician already has a job in this time window", [
					{
						scheduledStart: overlapping.scheduledStart,
						scheduledEnd: overlapping.scheduledEnd,
					},
				]);
			}

			await tx.assignment.update({
				where: { id: assignment.id },
				data: { scheduledStart: start, scheduledEnd: end },
			});

			await writeAuditLog(
				{
					actorId: adminId,
					action: "REQUEST_RESCHEDULED",
					entityType: "ServiceRequest",
					entityId: id,
					before: {
						scheduledStart: assignment.scheduledStart.toISOString(),
						scheduledEnd: assignment.scheduledEnd.toISOString(),
					},
					after: {
						scheduledStart: start.toISOString(),
						scheduledEnd: end.toISOString(),
					},
				},
				tx,
			);

			return tx.serviceRequest.findUniqueOrThrow({
				where: { id },
				select: dispatchSelect,
			});
		});

		return result;
	} catch (error) {
		if (isOverlapError(error)) {
			throw new AppError(409, "Technician already has a job in this time window", []);
		}

		throw error;
	}
};

export const dispatchService = {
    reviewRequestInDB,
    assignTechnicianInDB,
    rescheduleRequestInDB
}
