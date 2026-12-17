import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';

const uploadRoot = path.resolve(process.cwd(), 'uploads');
const resumeDir = path.join(uploadRoot, 'resumes');
const avatarDir = path.join(uploadRoot, 'avatars');
const companyDir = path.join(uploadRoot, 'companies');

[uploadRoot, resumeDir, avatarDir, companyDir].forEach((dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

const resumeStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, resumeDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${uuidv4()}${ext}`);
  },
});

const ALLOWED_RESUME_MIME = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

export const uploadResume = multer({
  storage: resumeStorage,
  limits: { fileSize: env.MAX_UPLOAD_SIZE },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_RESUME_MIME.has(file.mimetype) && ext !== '.pdf' && ext !== '.docx') {
      return cb(new AppError('Only PDF and DOCX resume files are allowed', 400, 'INVALID_FILE_TYPE'));
    }
    cb(null, true);
  },
});

const imageStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, avatarDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${uuidv4()}${ext}`);
  },
});

export const uploadImage = multer({
  storage: imageStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      return cb(new AppError('Only image files are allowed', 400, 'INVALID_FILE_TYPE'));
    }
    cb(null, true);
  },
});
