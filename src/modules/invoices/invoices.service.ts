import { Prisma } from "../../../prisma/generated/prisma/client";
import { InvoiceStatus, PaymentStatus, RequestStatus, UserRole } from "../../../prisma/generated/prisma/enums";
import { prisma } from "../../lib/prisma";
import { AppError } from "../../utils/appError";
import { writeAuditLog } from "../../utils/writeAuditLog";
import { IInvoiceItemPayload, IInvoiceQuery, ISetInvoiceItemsPayload } from "./invoices.interface";
import crypto from "node:crypto";

type TUser = { id: string; role: UserRole };

const invoiceListSelect = {
	id: true,
	invoiceNumber: true,
	subtotal: true,
	tax: true,
	total: true,
	status: true,
	issuedAt: true,
	request: { select: { id: true, title: true, status: true } },
};

const invoiceDetailSelect = {
	...invoiceListSelect,
	items: {
		select: { id: true, description: true, quantity: true, unitPrice: true },
	},
	payments: {
		orderBy: { createdAt: "desc" as const },
		select: {
			id: true,
			amount: true,
			status: true,
			paidAt: true,
			createdAt: true,
		},
	},
};

const getAccessFilter = (user: TUser): Prisma.InvoiceWhereInput => {
	if (user.role === UserRole.CUSTOMER) {
		return { request: { deletedAt: null, customer: { userId: user.id } } };
	}

	return { request: { deletedAt: null } };
};

const generateInvoiceNumber = () => {
	const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
	const random = crypto.randomBytes(3).toString("hex").toUpperCase();

	return `INV-${date}-${random}`;
};

const calculateTotals = (
	items: IInvoiceItemPayload[],
	taxPercent: number,
) => {
	let subtotal = new Prisma.Decimal(0);

	for (const item of items) {
		subtotal = subtotal.plus(
			new Prisma.Decimal(item.unitPrice).mul(item.quantity),
		);
	}

	const tax = subtotal.mul(taxPercent).div(100).toDecimalPlaces(2);
	const total = subtotal.plus(tax);

	return { subtotal, tax, total };
};

export const createEmptyInvoiceInTx = async (
	tx: Prisma.TransactionClient,
	requestId: string,
) => {
	const existing = await tx.invoice.findUnique({
		where: { requestId },
		select: { id: true, invoiceNumber: true },
	});

	if (existing) {
		return existing;
	}

	return tx.invoice.create({
		data: {
			invoiceNumber: generateInvoiceNumber(),
			requestId,
			subtotal: 0,
			tax: 0,
			total: 0,
		},
		select: { id: true, invoiceNumber: true },
	});
};

const setInvoiceItemsInDB = async (
	requestId: string,
	adminId: string,
	payload: ISetInvoiceItemsPayload,
) => {
	const request = await prisma.serviceRequest.findFirst({
		where: { id: requestId, deletedAt: null },
		select: {
			id: true,
			status: true,
			invoice: {
				select: { id: true, status: true, subtotal: true, tax: true, total: true },
			},
		},
	});

	if (!request) {
		throw new AppError(404, "Request not found", []);
	}

	if (request.status !== RequestStatus.INVOICED || !request.invoice) {
		throw new AppError(
			409,
			"Invoice items can only be set after the work is completed and before payment",
			[],
		);
	}

	const invoice = request.invoice;

	if (invoice.status !== InvoiceStatus.UNPAID) {
		throw new AppError(409, "This invoice is already paid", []);
	}

	const paidPayments = await prisma.payment.count({
		where: { invoiceId: invoice.id, status: PaymentStatus.SUCCESS },
	});

	if (paidPayments > 0) {
		throw new AppError(409, "This invoice already has a successful payment", []);
	}

	const { subtotal, tax, total } = calculateTotals(
		payload.items,
		payload.taxPercent ?? 0,
	);

	if (total.greaterThan("99999999.99")) {
		throw new AppError(400, "Invoice total is too large", []);
	}

	const result = await prisma.$transaction(async (tx) => {
		const updated = await tx.invoice.updateMany({
			where: { id: invoice.id, status: InvoiceStatus.UNPAID },
			data: { subtotal, tax, total },
		});

		if (updated.count === 0) {
			throw new AppError(409, "Invoice changed, please try again", []);
		}

		await tx.invoiceItem.deleteMany({ where: { invoiceId: invoice.id } });

		await tx.invoiceItem.createMany({
			data: payload.items.map((item) => ({
				invoiceId: invoice.id,
				description: item.description,
				quantity: item.quantity,
				unitPrice: item.unitPrice,
			})),
		});

		await writeAuditLog(
			{
				actorId: adminId,
				action: "INVOICE_UPDATED",
				entityType: "Invoice",
				entityId: invoice.id,
				before: {
					subtotal: invoice.subtotal.toString(),
					tax: invoice.tax.toString(),
					total: invoice.total.toString(),
				},
				after: {
					subtotal: subtotal.toString(),
					tax: tax.toString(),
					total: total.toString(),
					itemCount: payload.items.length,
				},
			},
			tx,
		);

		return tx.invoice.findUniqueOrThrow({
			where: { id: invoice.id },
			select: invoiceDetailSelect,
		});
	});

	return result;
};

const getAllInvoicesFromDB = async (user: TUser, query: IInvoiceQuery) => {
	const page = Math.max(Number(query.page) || 1, 1);
	const limit = Math.min(Math.max(Number(query.limit) || 10, 1), 100);
	const skip = (page - 1) * limit;

	const where: Prisma.InvoiceWhereInput = { ...getAccessFilter(user) };

	if (query.status) {
		where.status = query.status as InvoiceStatus;
	}

	if (query.q) {
		where.invoiceNumber = { contains: query.q, mode: "insensitive" };
	}

	const [data, total] = await Promise.all([
		prisma.invoice.findMany({
			where,
			select: invoiceListSelect,
			orderBy: { issuedAt: "desc" },
			skip,
			take: limit,
		}),
		prisma.invoice.count({ where }),
	]);

	return { data, meta: { page, limit, total } };
};

const getInvoiceByIdFromDB = async (id: string, user: TUser) => {
	const invoice = await prisma.invoice.findFirst({
		where: { id, ...getAccessFilter(user) },
		select: invoiceDetailSelect,
	});

	if (!invoice) {
		throw new AppError(404, "Invoice not found", []);
	}

	return invoice;
};

export const invoiceService = {
    setInvoiceItemsInDB,
    getAllInvoicesFromDB,
    getInvoiceByIdFromDB
}