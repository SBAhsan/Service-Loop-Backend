export interface IJobQuery {
	page?: string;
	limit?: string;
	status?: string;
}

export interface IUpdateJobStatusPayload {
	status: "ARRIVED" | "IN_PROGRESS" | "COMPLETED";
}

export interface ISubmitReportPayload {
	summary: string;
	partsUsed?: string;
}