import { generateOpaqueToken, hashOpaqueToken } from "@/shared/utils/crypto-token.js";

export interface GeneratedApiKey {
  readonly secret: string;
  readonly prefix: string;
  readonly hash: string;
}

export function generateApiKey(): GeneratedApiKey {
  const randomPart = generateOpaqueToken(32);
  const secret = `eca_${randomPart}`;
  return { secret, prefix: secret.slice(0, 12), hash: hashOpaqueToken(secret) };
}
export function hashApiKey(secret: string): string {
  return hashOpaqueToken(secret);
}
export function isApiKeyFormat(secret: string): boolean {
  return secret.startsWith("eca_") && secret.length >= 24;
}
