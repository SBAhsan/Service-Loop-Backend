export const isOverlapError = (error: any) => {
	const text = `${error?.message ?? ""} ${error?.cause?.message ?? ""} ${JSON.stringify(error?.meta ?? {})}`;

	return text.includes("Assignment_no_overlap") || text.includes("23P01");
};