import { Router } from "express";
import { UserRole } from "../../../prisma/generated/prisma/enums";
import { auth } from "../../middlewares/auth";
import { validateRequest } from "../../middlewares/validateRequest";
import { assignRequestSchema, reviewRequestSchema } from "./dispatch.validation";
import { dispatchController } from "./dispatch.controller";

const router = Router();

router.patch(
	"/:id/review",
	auth(UserRole.ADMIN),
	validateRequest(reviewRequestSchema),
	dispatchController.reviewRequest,
);

router.post(
	"/:id/assign",
	auth(UserRole.ADMIN),
	validateRequest(assignRequestSchema),
	dispatchController.assignTechnician,
);

export const dispatchRoute = router;