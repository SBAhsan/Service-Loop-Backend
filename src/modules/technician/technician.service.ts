import { Prisma, RequestStatus, UserRole } from "../../../prisma/generated/prisma/client";
import { checkTransition } from "../../common/statusTransitions";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../utils/appError";
import { writeAuditLog } from "../../utils/writeAuditLog";
import { IJobQuery, IUpdateJobStatusPayload } from "./technician.interface";

const findMyAssignment = async (requestId: string, userId: string) => {
	const assignment = await prisma.assignment.findFirst({
		where: {
			requestId,
			isActive: true,
			technician: { userId },
			request: { deletedAt: null },
		},
		select: {
			id: true,
			technicianId: true,
			request: { select: { id: true, status: true } },
		},
	});

	if (!assignment) {
		throw new AppError(404, "Job not found", []);
	}

	return assignment;
};

const getMyJobsFromDB = async (userId: string, query: IJobQuery) => {
	const page = Math.max(Number(query.page) || 1, 1);
	const limit = Math.min(Math.max(Number(query.limit) || 10, 1), 100);
	const skip = (page - 1) * limit;

	const where: Prisma.AssignmentWhereInput = {
		isActive: true,
		technician: { userId },
		request: { deletedAt: null },
	};

	if (query.status) {
		where.request = {
			deletedAt: null,
			status: query.status as RequestStatus,
		};
	}

	const [data, total] = await Promise.all([
		prisma.assignment.findMany({
			where,
			select: {
				id: true,
				scheduledStart: true,
				scheduledEnd: true,
				request: {
					select: {
						id: true,
						title: true,
						description: true,
						address: true,
						status: true,
						category: { select: { id: true, name: true } },
						customer: {
							select: { user: { select: { name: true, phone: true } } },
						},
					},
				},
			},
			orderBy: { scheduledStart: "asc" },
			skip,
			take: limit,
		}),
		prisma.assignment.count({ where }),
	]);

	return { data, meta: { page, limit, total } };
};

const updateJobStatusInDB = async (
	requestId: string,
	userId: string,
	payload: IUpdateJobStatusPayload,
) => {
	const assignment = await findMyAssignment(requestId, userId);

	const currentStatus = assignment.request.status;
	const newStatus = payload.status as RequestStatus;

	checkTransition(currentStatus, newStatus, UserRole.TECHNICIAN);

	const result = await prisma.$transaction(async (tx) => {
		const updated = await tx.serviceRequest.updateMany({
			where: { id: requestId, status: currentStatus },
			data: { status: newStatus },
		});

		if (updated.count === 0) {
			throw new AppError(409, "Request status changed, please try again", []);
		}

		await writeAuditLog(
			{
				actorId: userId,
				action: "REQUEST_STATUS_CHANGED",
				entityType: "ServiceRequest",
				entityId: requestId,
				before: { status: currentStatus },
				after: { status: newStatus },
			},
			tx,
		);

		return tx.serviceRequest.findUniqueOrThrow({
			where: { id: requestId },
			select: { id: true, title: true, status: true, updatedAt: true },
		});
	});

	return result;
};

export const technicianService = {
    getMyJobsFromDB,
    updateJobStatusInDB
}