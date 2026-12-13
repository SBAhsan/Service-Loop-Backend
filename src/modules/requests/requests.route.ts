import { Router } from "express";
import { UserRole } from "../../../prisma/generated/prisma/enums";
import { auth } from "../../middlewares/auth";
import { validateRequest } from "../../middlewares/validateRequest";
import { createRequestSchema, listRequestsSchema } from "./requests.validation";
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

export const requestRoute = router;
