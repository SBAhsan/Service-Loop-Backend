import { Router } from "express";
import { UserRole } from "../../../prisma/generated/prisma/enums";
import { auth } from "../../middlewares/auth";
import { validateRequest } from "../../middlewares/validateRequest";
import { upload } from "../../middlewares/upload";
import { attachmentController } from "./attachments.controller";
import { uploadAttachmentSchema } from "./attachments.validation";

const router = Router();

const allRoles = [UserRole.ADMIN, UserRole.CUSTOMER, UserRole.TECHNICIAN];

router.post(
	"/:id/attachments",
	auth(...allRoles),
	validateRequest(uploadAttachmentSchema),
	upload.single("image"),
	attachmentController.uploadAttachment,
);

export const attachmentRoute = router;