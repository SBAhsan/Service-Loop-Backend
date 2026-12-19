import { Prisma, RequestStatus } from "../../../prisma/generated/prisma/client";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../utils/appError";
import { IJobQuery } from "./technician.interface";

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

export const technicianService = {
    getMyJobsFromDB
}