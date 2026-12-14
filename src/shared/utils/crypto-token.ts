import { createHash, randomBytes } from "node:crypto";

export function generateOpaqueToken(byteLength = 48): string {
  return randomBytes(byteLength).toString("base64url");
}
export function hashOpaqueToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}
export function newId(): string {
  return crypto.randomUUID();
}
