import { Router } from "express";
import { UserRole } from "../../../prisma/generated/prisma/enums";
import { auth } from "../../middlewares/auth";
import { validateRequest } from "../../middlewares/validateRequest";
import { setInvoiceItemsSchema } from "./invoices.validation";
import { invoiceController } from "./invoices.controller";

const router = Router();

router.post(
	"/requests/:id/invoice",
	auth(UserRole.ADMIN),
	validateRequest(setInvoiceItemsSchema),
	invoiceController.setInvoiceItems,
);

export const invoiceRoute = router;