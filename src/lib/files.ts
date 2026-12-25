export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_FILES_PER_ITEM = 5;
export const MAX_NOTE_LENGTH = 1000;
export const MAX_LABEL_LENGTH = 160;
export const MAX_TITLE_LENGTH = 160;
export const MAX_NAME_LENGTH = 120;
export const MAX_EMAIL_LENGTH = 160;

const ALLOWED_EXTENSIONS = new Set([
  "pdf",
  "png",
  "jpg",
  "jpeg",
  "webp",
  "gif",
  "csv",
  "txt",
  "doc",
  "docx",
  "xls",
  "xlsx",
]);

const ALLOWED_MIME = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "text/csv",
  "text/plain",
  "application/csv",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/octet-stream",
]);

export function extensionOf(filename: string): string {
  const parts = filename.toLowerCase().split(".");
  return parts.length > 1 ? (parts.at(-1) ?? "") : "";
}

export function sanitizeFilename(filename: string): string {
  const base = filename.replace(/\\/g, "/").split("/").pop() ?? "upload";
  const cleaned = base.replace(/[^\w.\- ()[\]]+/g, "_").replace(/^\.+/, "").slice(0, 180);
  return cleaned || "upload";
}

const MIME_FOR_EXTENSION: Record<string, string[]> = {
  pdf: ["application/pdf", "application/octet-stream"],
  png: ["image/png", "application/octet-stream"],
  jpg: ["image/jpeg", "application/octet-stream"],
  jpeg: ["image/jpeg", "application/octet-stream"],
  webp: ["image/webp", "application/octet-stream"],
  gif: ["image/gif", "application/octet-stream"],
  csv: ["text/csv", "application/csv", "text/plain", "application/octet-stream"],
  txt: ["text/plain", "application/octet-stream"],
  doc: ["application/msword", "application/octet-stream"],
  docx: [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/octet-stream",
  ],
  xls: ["application/vnd.ms-excel", "application/octet-stream"],
  xlsx: [
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/octet-stream",
  ],
};

export function validateUpload(file: { name: string; type: string; size: number }): string | null {
  if (!file.name.trim()) return "Choose a file to upload.";
  if (file.size <= 0) return "That file is empty.";
  if (file.size > MAX_FILE_BYTES) return "Files must be 10 MB or smaller.";
  const ext = extensionOf(file.name);
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return "Use a PDF, image, CSV, spreadsheet, or Word document.";
  }
  const mime = (file.type || "application/octet-stream").toLowerCase();
  if (!ALLOWED_MIME.has(mime) && mime !== "") {
    return "That file type is not accepted.";
  }
  const allowedMimes = MIME_FOR_EXTENSION[ext] ?? [];
  if (mime && !allowedMimes.includes(mime)) {
    return "The file type does not match the file extension.";
  }
  return null;
}

function startsWith(bytes: Uint8Array, signature: number[]): boolean {
  if (bytes.length < signature.length) return false;
  return signature.every((value, index) => bytes[index] === value);
}

function asciiPrefix(bytes: Uint8Array, length: number): string {
  return Buffer.from(bytes.subarray(0, Math.min(bytes.length, length))).toString("latin1");
}

function looksLikeBlockedContent(bytes: Uint8Array): boolean {
  if (startsWith(bytes, [0x4d, 0x5a]) || startsWith(bytes, [0x7f, 0x45, 0x4c, 0x46])) return true;
  const head = asciiPrefix(bytes, 256).trimStart().toLowerCase();
  return (
    head.startsWith("<!doctype html") ||
    head.startsWith("<html") ||
    head.startsWith("<svg") ||
    head.startsWith("<?xml") ||
    head.startsWith("<script") ||
    head.startsWith("#!")
  );
}

function isProbablyText(bytes: Uint8Array): boolean {
  const sample = bytes.subarray(0, Math.min(bytes.length, 1024));
  return !sample.includes(0);
}

export function validateUploadContent(filename: string, content: Uint8Array): string | null {
  if (content.length === 0) return "That file is empty.";
  if (looksLikeBlockedContent(content)) {
    return "That file content is not accepted.";
  }
  const ext = extensionOf(filename);
  if (ext === "pdf") return startsWith(content, [0x25, 0x50, 0x44, 0x46]) ? null : "That file is not a valid PDF.";
  if (ext === "png") {
    return startsWith(content, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) ? null : "That file is not a valid PNG.";
  }
  if (ext === "jpg" || ext === "jpeg") {
    return startsWith(content, [0xff, 0xd8, 0xff]) ? null : "That file is not a valid JPEG.";
  }
  if (ext === "gif") {
    const head = asciiPrefix(content, 6);
    return head === "GIF87a" || head === "GIF89a" ? null : "That file is not a valid GIF.";
  }
  if (ext === "webp") {
    const head = asciiPrefix(content, 12);
    return head.startsWith("RIFF") && head.slice(8, 12) === "WEBP" ? null : "That file is not a valid WebP image.";
  }
  if (ext === "docx" || ext === "xlsx") {
    return startsWith(content, [0x50, 0x4b, 0x03, 0x04]) ? null : "That Office file is not a valid document.";
  }
  if (ext === "doc" || ext === "xls") {
    return startsWith(content, [0xd0, 0xcf, 0x11, 0xe0]) ? null : "That Office file is not a valid document.";
  }
  if (ext === "csv" || ext === "txt") {
    return isProbablyText(content) ? null : "That text file contains binary data.";
  }
  return "That file content is not accepted.";
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const ACCEPT_ATTR =
  ".pdf,.png,.jpg,.jpeg,.webp,.gif,.csv,.txt,.doc,.docx,.xls,.xlsx,application/pdf,image/*,text/csv,text/plain";
