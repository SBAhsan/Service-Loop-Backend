export interface IReviewPayload {
	action: "APPROVE" | "REJECT";
	reason?: string;
}

export interface IAssignPayload {
	technicianId: string;
	scheduledStart: string;
	scheduledEnd: string;
}

export interface IReschedulePayload {
	scheduledStart: string;
	scheduledEnd: string;
}