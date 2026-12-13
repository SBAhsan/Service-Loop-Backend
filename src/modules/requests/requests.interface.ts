export interface ICreateRequestPayload {
	title: string;
	description: string;
	address: string;
	categoryId: string;
	preferredDate?: string;
}

export interface IUpdateRequestPayload {
	title?: string;
	description?: string;
	address?: string;
	categoryId?: string;
	preferredDate?: string;
}

export interface IRequestQuery {
	page?: string;
	limit?: string;
	status?: string;
	categoryId?: string;
	fromDate?: string;
	toDate?: string;
	sortBy?: string;
	sortOrder?: string;
	q?: string;
}