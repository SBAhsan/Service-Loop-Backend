import { RequestStatus, UserRole } from "../../prisma/generated/prisma/enums";
import { AppError } from "../utils/appError";

type TTransition = { to: RequestStatus; roles: UserRole[] };

const transitions: Record<RequestStatus, TTransition[]> = {
	PENDING: [
		{ to: "APPROVED", roles: ["ADMIN"] },
		{ to: "REJECTED", roles: ["ADMIN"] },
		{ to: "CANCELLED", roles: ["CUSTOMER", "ADMIN"] },
	],
	APPROVED: [
		{ to: "ASSIGNED", roles: ["ADMIN"] },
		{ to: "CANCELLED", roles: ["CUSTOMER", "ADMIN"] },
	],
	ASSIGNED: [
		{ to: "SCHEDULED", roles: ["ADMIN"] },
		{ to: "CANCELLED", roles: ["CUSTOMER", "ADMIN"] },
	],
	SCHEDULED: [
		{ to: "ARRIVED", roles: ["TECHNICIAN", "ADMIN"] },
		{ to: "CANCELLED", roles: ["CUSTOMER", "ADMIN"] },
	],
	ARRIVED: [
		{ to: "IN_PROGRESS", roles: ["TECHNICIAN", "ADMIN"] },
		{ to: "CANCELLED", roles: ["CUSTOMER", "ADMIN"] },
	],
	IN_PROGRESS: [{ to: "COMPLETED", roles: ["TECHNICIAN", "ADMIN"] }],
	COMPLETED: [{ to: "INVOICED", roles: ["ADMIN"] }],
	INVOICED: [{ to: "PAID", roles: ["ADMIN"] }],
	PAID: [],
	REJECTED: [],
	CANCELLED: [],
};

export const checkTransition = (
	from: RequestStatus,
	to: RequestStatus,
	role: UserRole,
) => {
	const transition = transitions[from].find((t) => t.to === to);

	if (!transition) {
		throw new AppError(409, `Cannot change status from ${from} to ${to}`, []);
	}

	if (!transition.roles.includes(role)) {
		throw new AppError(403, "You are not allowed to make this status change", []);
	}
};