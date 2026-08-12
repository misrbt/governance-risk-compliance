import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import multer from 'multer';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_ROOT = path.join(__dirname, '..', '..');

export const POLICY_UPLOAD_ROOT = path.join(BACKEND_ROOT, 'uploads', 'policies');

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'image/png',
  'image/jpeg',
]);

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

const policyStorage = multer.diskStorage({
  destination(req, _file, cb) {
    const policyId = String(req.params.id);
    const dir = path.join(POLICY_UPLOAD_ROOT, policyId);
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename(_req, file, cb) {
    cb(null, `${randomUUID()}-${file.originalname}`);
  },
});

export const uploadPolicyAttachment = multer({
  storage: policyStorage,
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new Error('Unsupported file type'));
      return;
    }
    cb(null, true);
  },
});

const DESCRIPTION_IMAGE_MIME_TYPES = new Set(['image/png', 'image/jpeg']);

export const uploadPolicyDescriptionImage = multer({
  storage: policyStorage,
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter(_req, file, cb) {
    if (!DESCRIPTION_IMAGE_MIME_TYPES.has(file.mimetype)) {
      cb(new Error('Description image must be PNG or JPEG'));
      return;
    }
    cb(null, true);
  },
});

export const FINDING_UPLOAD_ROOT = path.join(BACKEND_ROOT, 'uploads', 'findings');

const findingStorage = multer.diskStorage({
  destination(req, _file, cb) {
    const findingId = Number(req.params.id);
    const responseId = Number(req.params.responseId);
    if (!Number.isInteger(findingId) || findingId <= 0 || !Number.isInteger(responseId) || responseId <= 0) {
      cb(new Error('Invalid finding or response id'), '');
      return;
    }
    const dir = path.join(FINDING_UPLOAD_ROOT, String(findingId), String(responseId));
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename(_req, file, cb) {
    cb(null, `${randomUUID()}-${file.originalname}`);
  },
});

export const uploadFindingAttachment = multer({
  storage: findingStorage,
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new Error('Unsupported file type'));
      return;
    }
    cb(null, true);
  },
});
