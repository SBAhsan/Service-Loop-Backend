export interface IInvoiceItemPayload {
	description: string;
	quantity: number;
	unitPrice: number;
}

export interface ISetInvoiceItemsPayload {
	items: IInvoiceItemPayload[];
	taxPercent?: number;
}

export interface IInvoiceQuery {
	page?: string;
	limit?: string;
	status?: string;
	q?: string;
}