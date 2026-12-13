import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma";
import { UserRole } from "./generated/prisma/enums";

const seedAdmin = async () => {
	const email = "admin@serviceloop.com";

	const existing = await prisma.user.findUnique({ where: { email } });

	if (existing) {
		console.log("Admin already exists");
		return;
	}

	await prisma.user.create({
		data: {
			name: "Super Admin",
			email,
			password: await bcrypt.hash("Admin@12345", 10),
			role: UserRole.ADMIN,
		},
	});

	console.log("Admin created");
};

seedAdmin()
	.catch((error) => {
		console.error(error);
		process.exit(1);
	})
	.finally(() => prisma.$disconnect());