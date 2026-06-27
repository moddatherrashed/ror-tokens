import { RORToken, AgeResult } from "./types";
import { parseToken, decodePayload, verifySignature } from "./crypto";
import { computeAge, computeWeight } from "./weight";

// How long the current holder has had this claim.

export function age(token: RORToken): AgeResult | null {
  const parts = parseToken(token);
  if (!parts) return null;
  const payload = decodePayload(parts.encoded);
  if (!payload) return null;
  return computeAge(payload.iat);
}

// Trust score — goes up with age, down with each generation passed down.

export function weight(token: RORToken): number | null {
  const parts = parseToken(token);
  if (!parts) return null;
  const payload = decodePayload(parts.encoded);
  if (!payload) return null;
  return computeWeight(payload);
}

// Everyone who has held this claim, in order.

export function lineage(token: RORToken): string[] {
  const parts = parseToken(token);
  if (!parts) return [];
  const payload = decodePayload(parts.encoded);
  return payload?.lineage ?? [];
}

// Where the claim was first issued. Stays the same no matter how many times
// remember() is called.

export function origin(token: RORToken): string | null {
  const parts = parseToken(token);
  if (!parts) return null;
  const payload = decodePayload(parts.encoded);
  return payload?.origin ?? null;
}

// 0 = original holder, 1 = first inheritor, and so on.

export function generation(token: RORToken): number | null {
  const parts = parseToken(token);
  if (!parts) return null;
  const payload = decodePayload(parts.encoded);
  return payload?.generation ?? null;
}

export function isROR(token: string): boolean {
  const parts = parseToken(token);
  if (!parts) return false;
  const payload = decodePayload(parts.encoded);
  return payload?.ror === true;
}

// Read the payload without checking the signature. Fine for debugging,
// but use verify() when you actually need to authenticate someone.

export function decode(token: RORToken) {
  const parts = parseToken(token);
  if (!parts) return null;
  return decodePayload(parts.encoded);
}
