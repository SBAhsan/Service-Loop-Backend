import { Router } from "express";
import { auth } from "../../middlewares/auth";
import { UserRole } from "../../../prisma/generated/prisma/enums";
import { validateRequest } from "../../middlewares/validateRequest";
import { listJobsSchema } from "./technician.validation";
import { technicianController } from "./technician.controller";

const router = Router();

router.get(
	"/technician/jobs",
	auth(UserRole.TECHNICIAN),
	validateRequest(listJobsSchema),
	technicianController.getMyJobs,
);

export const technicianRoute = router;