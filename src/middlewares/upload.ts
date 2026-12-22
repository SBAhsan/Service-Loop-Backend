import multer from "multer";
import { AppError } from "../utils/appError";

const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

export const upload = multer({
	storage: multer.memoryStorage(),
	limits: { fileSize: 5 * 1024 * 1024, files: 1 },
	fileFilter: (req, file, cb) => {
		if (!allowedTypes.includes(file.mimetype)) {
			return cb(
				new AppError(400, "Only JPEG, PNG and WebP images are allowed", []),
			);
		}

		cb(null, true);
	},
});