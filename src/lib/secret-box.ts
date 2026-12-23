import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

// Encrypts small secrets kept in the database (authenticator keys), so a copy of the
// database alone is not enough to make sign-in codes. The key comes from AUTH_SECRET,
// which lives only in the server's environment. Changing AUTH_SECRET makes stored keys
// unreadable: staff then set up their authenticator again (an admin resets it).
function key(): Buffer {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) throw new Error("AUTH_SECRET must be set to encrypt stored secrets");
  return Buffer.from(hkdfSync("sha256", secret, "pahar-safar", "secret-box:v1", 32));
}

// Stored as "v1.<iv>.<tag>.<data>", all base64url.
export function seal(plain: Buffer): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(plain), cipher.final()]);
  return ["v1", iv, cipher.getAuthTag(), data].map((part) => (typeof part === "string" ? part : part.toString("base64url"))).join(".");
}

export function open(sealed: string): Buffer {
  const [version, iv, tag, data] = sealed.split(".");
  if (version !== "v1" || !iv || !tag || !data) throw new Error("Unknown sealed format");
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]);
}
