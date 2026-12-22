import { UserRole } from "../../../prisma/generated/prisma/enums";

export interface IAttachmentUser {
	id: string;
	role: UserRole;
}