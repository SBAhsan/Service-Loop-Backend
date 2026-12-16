import { Router } from "express";
import { UserRole } from "../../../prisma/generated/prisma/enums";
import { auth } from "../../middlewares/auth";
import { validateRequest } from "../../middlewares/validateRequest";
import { cancelRequestSchema, createRequestSchema, listRequestsSchema, requestIdSchema, updateRequestSchema } from "./requests.validation";
import { requestController } from "./requests.controller";

const router = Router();

const allRoles = [UserRole.ADMIN, UserRole.CUSTOMER, UserRole.TECHNICIAN];

router.post(
	"/",
	auth(UserRole.CUSTOMER),
	validateRequest(createRequestSchema),
	requestController.createRequest,
);

router.get(
	"/",
	auth(...allRoles),
	validateRequest(listRequestsSchema),
	requestController.getAllRequests,
);

router.get(
	"/:id",
	auth(...allRoles),
	validateRequest(requestIdSchema),
	requestController.getRequestById,
);

router.patch(
	"/:id",
	auth(UserRole.CUSTOMER),
	validateRequest(updateRequestSchema),
	requestController.updateRequest,
);

router.delete(
	"/:id",
	auth(UserRole.ADMIN, UserRole.CUSTOMER),
	validateRequest(requestIdSchema),
	requestController.deleteRequest,
);

router.post(
	"/:id/cancel",
	auth(UserRole.ADMIN, UserRole.CUSTOMER),
	validateRequest(cancelRequestSchema),
	requestController.cancelRequest,
);

export const requestRoute = router;
