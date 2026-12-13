import { Router } from "express";
import { UserRole } from "../../../prisma/generated/prisma/enums";
import { auth } from "../../middlewares/auth";
import { validateRequest } from "../../middlewares/validateRequest";
import { createRequestSchema } from "./requests.validation";
import { requestController } from "./requests.controller";

const router = Router();

const allRoles = [UserRole.ADMIN, UserRole.CUSTOMER, UserRole.TECHNICIAN];

router.post(
	"/",
	auth(UserRole.CUSTOMER),
	validateRequest(createRequestSchema),
	requestController.createRequest,
);

export const requestRoute = router;
