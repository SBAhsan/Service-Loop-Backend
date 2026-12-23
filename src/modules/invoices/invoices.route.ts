import { Router } from "express";
import { UserRole } from "../../../prisma/generated/prisma/enums";
import { auth } from "../../middlewares/auth";
import { validateRequest } from "../../middlewares/validateRequest";
import { invoiceIdSchema, listInvoicesSchema, setInvoiceItemsSchema } from "./invoices.validation";
import { invoiceController } from "./invoices.controller";

const router = Router();

router.post(
	"/requests/:id/invoice",
	auth(UserRole.ADMIN),
	validateRequest(setInvoiceItemsSchema),
	invoiceController.setInvoiceItems,
);

router.get(
	"/invoices",
	auth(UserRole.ADMIN, UserRole.CUSTOMER),
	validateRequest(listInvoicesSchema),
	invoiceController.getAllInvoices,
);

router.get(
	"/invoices/:id",
	auth(UserRole.ADMIN, UserRole.CUSTOMER),
	validateRequest(invoiceIdSchema),
	invoiceController.getInvoiceById,
);

export const invoiceRoute = router;