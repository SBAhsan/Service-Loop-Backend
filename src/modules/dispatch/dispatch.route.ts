import { Router } from "express";
import { UserRole } from "../../../prisma/generated/prisma/enums";
import { auth } from "../../middlewares/auth";
import { validateRequest } from "../../middlewares/validateRequest";
import { reviewRequestSchema } from "./dispatch.validation";
import { dispatchController } from "./dispatch.controller";

const router = Router();

router.patch(
	"/:id/review",
	auth(UserRole.ADMIN),
	validateRequest(reviewRequestSchema),
	dispatchController.reviewRequest,
);

export const dispatchRoute = router;