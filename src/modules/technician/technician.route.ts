import { Router } from "express";
import { auth } from "../../middlewares/auth";
import { UserRole } from "../../../prisma/generated/prisma/enums";
import { validateRequest } from "../../middlewares/validateRequest";
import { listJobsSchema, submitReportSchema, updateJobStatusSchema } from "./technician.validation";
import { technicianController } from "./technician.controller";

const router = Router();

router.get(
	"/technician/jobs",
	auth(UserRole.TECHNICIAN),
	validateRequest(listJobsSchema),
	technicianController.getMyJobs,
);

router.patch(
	"/requests/:id/status",
	auth(UserRole.TECHNICIAN),
	validateRequest(updateJobStatusSchema),
	technicianController.updateJobStatus,
);

router.post(
	"/requests/:id/report",
	auth(UserRole.TECHNICIAN),
	validateRequest(submitReportSchema),
	technicianController.submitReport,
);

export const technicianRoute = router;