import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma";
import { UserRole } from "./generated/prisma/enums";

const hash = (password: string) => bcrypt.hash(password, 10);

const seedAdmin = async () => {
	await prisma.user.upsert({
		where: { email: "admin@serviceloop.com" },
		update: {},
		create: {
			name: "Super Admin",
			email: "admin@serviceloop.com",
			password: await hash("Admin@12345"),
			phone: "01700000000",
			role: UserRole.ADMIN,
		},
	});
};

const seedSkillsAndCategories = async () => {
	const skillNames = [
		"AC Repair",
		"Plumbing",
		"Electrical",
		"Appliance Repair",
		"Cleaning",
	];

	const skills: Record<string, string> = {};

	for (const name of skillNames) {
		const skill = await prisma.skill.upsert({
			where: { name },
			update: {},
			create: { name },
		});
		skills[name] = skill.id;
	}

	const categories = [
		{ name: "AC Service", description: "AC repair and servicing", skill: "AC Repair" },
		{ name: "Plumbing", description: "Pipes, taps and leakage", skill: "Plumbing" },
		{ name: "Electrical Work", description: "Wiring, switches and fittings", skill: "Electrical" },
		{ name: "Appliance Repair", description: "Fridge, washing machine, oven", skill: "Appliance Repair" },
		{ name: "Home Cleaning", description: "Deep cleaning for homes", skill: "Cleaning" },
	];

	for (const category of categories) {
		await prisma.serviceCategory.upsert({
			where: { name: category.name },
			update: {},
			create: {
				name: category.name,
				description: category.description,
				requiredSkillId: skills[category.skill],
			},
		});
	}

	return skills;
};

const seedTechnician = async (skills: Record<string, string>) => {
	const user = await prisma.user.upsert({
		where: { email: "karim@serviceloop.com" },
		update: {},
		create: {
			name: "Karim Hossain",
			email: "karim@serviceloop.com",
			password: await hash("Karim@12345"),
			phone: "01812345678",
			role: UserRole.TECHNICIAN,
			technicianProfile: {
				create: { bio: "AC and electrical repair, 5 years experience" },
			},
		},
		include: { technicianProfile: true },
	});

	await prisma.technicianSkill.createMany({
		data: [
			{ technicianId: user.technicianProfile!.id, skillId: skills["AC Repair"] as string },
			{ technicianId: user.technicianProfile!.id, skillId: skills["Electrical"] as string},
		],
		skipDuplicates: true,
	});
};

const seedCustomer = async () => {
	await prisma.user.upsert({
		where: { email: "rahim@serviceloop.com" },
		update: {},
		create: {
			name: "Rahim Uddin",
			email: "rahim@serviceloop.com",
			password: await hash("Rahim@12345"),
			phone: "01712345678",
			role: UserRole.CUSTOMER,
			customerProfile: {
				create: { address: "Agrabad, Chattogram" },
			},
		},
	});
};

const main = async () => {
	await seedAdmin();
	const skills = await seedSkillsAndCategories();
	await seedTechnician(skills);
	await seedCustomer();
	console.log("Seed completed");
};

main()
	.catch((error) => {
		console.error(error);
		process.exit(1);
	})
	.finally(() => prisma.$disconnect());