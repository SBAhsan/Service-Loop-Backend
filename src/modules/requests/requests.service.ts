import { Prisma } from "../../../prisma/generated/prisma/client";
import { RequestStatus, UserRole } from "../../../prisma/generated/prisma/enums";
import { checkTransition } from "../../common/statusTransitions";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../utils/appError";
import { writeAuditLog } from "../../utils/writeAuditLog";
import { ICreateRequestPayload, IRequestQuery, IUpdateRequestPayload } from "./requests.interface";

type TUser = { 
    id: string;
    role: UserRole 
};

const requestListSelect = {
	id: true,
	title: true,
	description: true,
	address: true,
	preferredDate: true,
	status: true,
	createdAt: true,
	category: { select: { id: true, name: true } },
	customer: {
		select: {
			id: true,
			user: { select: { id: true, name: true, phone: true } },
		},
	},
	assignments: {
		where: { isActive: true },
		select: {
			id: true,
			scheduledStart: true,
			scheduledEnd: true,
			technician: {
				select: {
					id: true,
					user: { select: { name: true, phone: true } },
				},
			},
		},
	},
};

const requestDetailSelect = {
	...requestListSelect,
	rejectReason: true,
	cancelReason: true,
	updatedAt: true,
	assignments: {
		orderBy: { createdAt: "desc" as const },
		select: {
			id: true,
			isActive: true,
			scheduledStart: true,
			scheduledEnd: true,
			createdAt: true,
			technician: {
				select: {
					id: true,
					user: { select: { name: true, phone: true } },
				},
			},
		},
	},
	attachments: { select: { id: true, url: true, createdAt: true } },
	report: {
		select: { id: true, summary: true, partsUsed: true, createdAt: true },
	},
	invoice: {
		select: { id: true, invoiceNumber: true, total: true, status: true },
	},
	feedback: { select: { id: true, rating: true, comment: true } },
};


const getAccessFilter = (user: TUser): Prisma.ServiceRequestWhereInput => {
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


const checkCategory = async (categoryId: string) => {
	const category = await prisma.serviceCategory.findFirst({
		where: { id: categoryId, deletedAt: null },
	});

	if (!category) {
		throw new AppError(404, "Category not found", []);
	}
};


const createRequestInDB = async (
	userId: string,
	payload: ICreateRequestPayload,
) => {
	const customer = await prisma.customerProfile.findUnique({
		where: { userId },
	});

	if (!customer) {
		throw new AppError(404, "Customer profile not found", []);
	}

	await checkCategory(payload.categoryId);

	const result = await prisma.$transaction(async (tx) => {
		const request = await tx.serviceRequest.create({
			data: {
				title: payload.title,
				description: payload.description,
				address: payload.address,
				categoryId: payload.categoryId,
				customerId: customer.id,
				preferredDate: payload.preferredDate
					? new Date(payload.preferredDate)
					: undefined,
			},
			select: requestListSelect,
		});

		await writeAuditLog(
			{
				actorId: userId,
				action: "REQUEST_CREATED",
				entityType: "ServiceRequest",
				entityId: request.id,
				after: { title: request.title, status: request.status },
			},
			tx,
		);

		return request;
	});

	return result;
};

const getAllRequestsFromDB = async (user: TUser, query: IRequestQuery) => {
	const page = Math.max(Number(query.page) || 1, 1);
	const limit = Math.min(Math.max(Number(query.limit) || 10, 1), 100);
	const skip = (page - 1) * limit;

	const where: Prisma.ServiceRequestWhereInput = {
		deletedAt: null,
		...getAccessFilter(user),
	};

	if (query.status) {
		where.status = query.status as RequestStatus;
	}

	if (query.categoryId) {
		where.categoryId = query.categoryId;
	}

	if (query.fromDate || query.toDate) {
		const createdAt: Prisma.DateTimeFilter = {};

		if (query.fromDate) {
			createdAt.gte = new Date(query.fromDate);
		}

		if (query.toDate) {
			const to = new Date(query.toDate);
			if (query.toDate.length === 10) {
				to.setUTCHours(23, 59, 59, 999);
			}
			createdAt.lte = to;
		}

		where.createdAt = createdAt;
	}

	if (query.q) {
		where.OR = [
			{ title: { contains: query.q, mode: "insensitive" } },
			{ description: { contains: query.q, mode: "insensitive" } },
		];
	}

	const sortBy = query.sortBy ?? "createdAt";
	const sortOrder = query.sortOrder ?? "desc";

	const [data, total] = await Promise.all([
		prisma.serviceRequest.findMany({
			where,
			select: requestListSelect,
			orderBy: {
				[sortBy]: sortOrder,
			} as Prisma.ServiceRequestOrderByWithRelationInput,
			skip,
			take: limit,
		}),
		prisma.serviceRequest.count({ where }),
	]);

	return { data, meta: { page, limit, total } };
};

const getRequestByIdFromDB = async (id: string, user: TUser) => {
	const request = await prisma.serviceRequest.findFirst({
		where: { id, deletedAt: null, ...getAccessFilter(user) },
		select: requestDetailSelect,
	});

	if (!request) {
		throw new AppError(404, "Request not found", []);
	}

	return request;
};

const updateRequestInDB = async (
	id: string,
	userId: string,
	payload: IUpdateRequestPayload,
) => {
	const request = await prisma.serviceRequest.findFirst({
		where: { id, deletedAt: null, customer: { userId } },
	});

	if (!request) {
		throw new AppError(404, "Request not found", []);
	}

	if (request.status !== RequestStatus.PENDING) {
		throw new AppError(409, "Only pending requests can be edited", []);
	}

	if (payload.categoryId) {
		await checkCategory(payload.categoryId);
	}

	const before = {
		title: request.title,
		description: request.description,
		address: request.address,
		categoryId: request.categoryId,
		preferredDate: request.preferredDate?.toISOString() ?? null,
	};

	const after = {
		title: payload.title ?? request.title,
		description: payload.description ?? request.description,
		address: payload.address ?? request.address,
		categoryId: payload.categoryId ?? request.categoryId,
		preferredDate: payload.preferredDate ?? before.preferredDate,
	};

	const result = await prisma.$transaction(async (tx) => {
		const updated = await tx.serviceRequest.updateMany({
			where: { id, status: RequestStatus.PENDING },
			data: {
				title: payload.title,
				description: payload.description,
				address: payload.address,
				categoryId: payload.categoryId,
				preferredDate: payload.preferredDate
					? new Date(payload.preferredDate)
					: undefined,
			},
		});

		if (updated.count === 0) {
			throw new AppError(409, "Request is no longer pending", []);
		}

		await writeAuditLog(
			{
				actorId: userId,
				action: "REQUEST_UPDATED",
				entityType: "ServiceRequest",
				entityId: id,
				before,
				after,
			},
			tx,
		);

		return tx.serviceRequest.findUniqueOrThrow({
			where: { id },
			select: requestListSelect,
		});
	});

	return result;
};

const deleteRequestInDB = async (id: string, user: TUser) => {
	const request = await prisma.serviceRequest.findFirst({
		where: { id, deletedAt: null, ...getAccessFilter(user) },
	});

	if (!request) {
		throw new AppError(404, "Request not found", []);
	}

	const deletableStatuses: RequestStatus[] = [
		RequestStatus.PENDING,
		RequestStatus.REJECTED,
		RequestStatus.CANCELLED,
	];

	if (!deletableStatuses.includes(request.status)) {
		throw new AppError(
			409,
			"Only pending, rejected or cancelled requests can be deleted",
			[],
		);
	}

	await prisma.$transaction(async (tx) => {
		const deleted = await tx.serviceRequest.updateMany({
			where: { id, status: { in: deletableStatuses } },
			data: { deletedAt: new Date() },
		});

		if (deleted.count === 0) {
			throw new AppError(409, "Request status changed, please try again", []);
		}

		await writeAuditLog(
			{
				actorId: user.id,
				action: "REQUEST_DELETED",
				entityType: "ServiceRequest",
				entityId: id,
				before: { status: request.status },
			},
			tx,
		);
	});

	return null;
};

const cancelRequestInDB = async (
	id: string,
	user: TUser,
	reason?: string,
) => {
	const request = await prisma.serviceRequest.findFirst({
		where: { id, deletedAt: null, ...getAccessFilter(user) },
	});

	if (!request) {
		throw new AppError(404, "Request not found", []);
	}

	checkTransition(request.status, RequestStatus.CANCELLED, user.role);

	const result = await prisma.$transaction(async (tx) => {
		const updated = await tx.serviceRequest.updateMany({
			where: { id, status: request.status },
			data: { status: RequestStatus.CANCELLED, cancelReason: reason },
		});

		if (updated.count === 0) {
			throw new AppError(409, "Request status changed, please try again", []);
		}

		await tx.assignment.updateMany({
			where: { requestId: id, isActive: true },
			data: { isActive: false },
		});

		await writeAuditLog(
			{
				actorId: user.id,
				action: "REQUEST_CANCELLED",
				entityType: "ServiceRequest",
				entityId: id,
				before: { status: request.status },
				after: { status: RequestStatus.CANCELLED, reason: reason ?? null },
			},
			tx,
		);

		return tx.serviceRequest.findUniqueOrThrow({
			where: { id },
			select: requestListSelect,
		});
	});

	return result;
};


export const requestService = {
    createRequestInDB,
    getAllRequestsFromDB,
    getRequestByIdFromDB,
    updateRequestInDB,
    deleteRequestInDB,
    cancelRequestInDB
}