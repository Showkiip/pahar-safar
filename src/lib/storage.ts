import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { t } from "./strings";

// Local-disk storage for development. To move to cloud storage, reimplement the
// exported functions here; nothing else touches the filesystem.
const ROOT = path.resolve(/* turbopackIgnore: true */ process.env.STORAGE_DIR ?? "./storage");
// Hosts such as Hostinger replace the app folder on every deploy, so a relative path
// would lose every upload. Production must point outside the app.
if (process.env.NODE_ENV === "production" && !path.isAbsolute(process.env.STORAGE_DIR ?? "")) {
  console.warn("STORAGE_DIR should be an absolute path outside the app folder, or uploads are lost on redeploy.");
}
const PUBLIC_ROOT = path.join(ROOT, "public");
const PRIVATE_ROOT = path.join(ROOT, "private");
const PUBLIC_URL_PREFIX = "/uploads/";

export const MAX_FILE_BYTES = 5 * 1024 * 1024;

export class UploadError extends Error {}

type Sniffed = { ext: string; contentType: string };

// Trusts the file's bytes, not its name or the browser-supplied type.
function sniff(b: Buffer): Sniffed | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", contentType: "image/jpeg" };
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return { ext: "png", contentType: "image/png" };
  if (b.length >= 12 && b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP")
    return { ext: "webp", contentType: "image/webp" };
  if (b.length >= 5 && b.toString("latin1", 0, 5) === "%PDF-") return { ext: "pdf", contentType: "application/pdf" };
  return null;
}

async function inspect(file: File, allowPdf: boolean) {
  if (file.size > MAX_FILE_BYTES) throw new UploadError(t.upload.tooLarge);
  const buffer = Buffer.from(await file.arrayBuffer());
  const kind = sniff(buffer);
  if (!kind || (kind.ext === "pdf" && !allowPdf)) {
    throw new UploadError(allowPdf ? t.upload.badDocType : t.upload.badType);
  }
  return { buffer, kind };
}

export async function validateImages(files: File[]) {
  return Promise.all(files.map((f) => inspect(f, false)));
}

export async function validateDocument(file: File) {
  return inspect(file, true);
}

export async function validatePdfs(files: File[]) {
  const items = await Promise.all(files.map((f) => inspect(f, true)));
  if (items.some((item) => item.kind.ext !== "pdf")) throw new UploadError(t.upload.pdfOnly);
  return items;
}

// Stores an inspected image or PDF in the public area and returns its address.
export async function storePublicImage(item: { buffer: Buffer; kind: Sniffed }, folder: string) {
  const dir = path.join(PUBLIC_ROOT, folder);
  await mkdir(dir, { recursive: true });
  const name = `${randomUUID()}.${item.kind.ext}`;
  await writeFile(path.join(dir, name), item.buffer);
  return `${PUBLIC_URL_PREFIX}${folder}/${name}`;
}

export async function storePrivateDocument(item: { buffer: Buffer; kind: Sniffed }) {
  await mkdir(PRIVATE_ROOT, { recursive: true });
  const storageKey = `${randomUUID()}.${item.kind.ext}`;
  await writeFile(path.join(PRIVATE_ROOT, storageKey), item.buffer);
  return { storageKey, contentType: item.kind.contentType };
}

function within(root: string, relative: string) {
  const resolved = path.resolve(root, relative);
  return resolved.startsWith(root + path.sep) ? resolved : null;
}

export async function readPrivateDocument(storageKey: string) {
  const file = within(PRIVATE_ROOT, storageKey);
  return file ? readFile(file) : null;
}

export async function deletePrivateDocument(storageKey: string) {
  const file = within(PRIVATE_ROOT, storageKey);
  if (file) await unlink(file).catch(() => undefined);
}

export async function deletePublicFile(url: string) {
  if (!url.startsWith(PUBLIC_URL_PREFIX)) return;
  const file = within(PUBLIC_ROOT, url.slice(PUBLIC_URL_PREFIX.length));
  if (file) await unlink(file).catch(() => undefined);
}

const PUBLIC_TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
  // Only the seed script writes SVGs; uploads are limited to raster formats above.
  ".svg": "image/svg+xml",
};

export async function readPublicFile(segments: string[]) {
  const file = within(PUBLIC_ROOT, segments.join("/"));
  if (!file) return null;
  const contentType = PUBLIC_TYPES[path.extname(file).toLowerCase()];
  if (!contentType) return null;
  try {
    return { body: await readFile(file), contentType };
  } catch {
    return null;
  }
}
