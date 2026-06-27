import { createHmac, timingSafeEqual } from "crypto";
import { RORPayload } from "./types";

export function encodePayload(payload: RORPayload): string {
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}

export function decodePayload(encoded: string): RORPayload | null {
  try {
    const json = Buffer.from(encoded, "base64url").toString("utf8");
    return JSON.parse(json) as RORPayload;
  } catch {
    return null;
  }
}

export function sign(encoded: string, secret: string): string {
  return createHmac("sha256", secret).update(encoded).digest("base64url");
}

// Token format: {base64url_payload}.{hmac_signature}
// No JWT-style header, keeps things simple and harder to spoof.

export function buildToken(payload: RORPayload, secret: string): string {
  const encoded = encodePayload(payload);
  const sig = sign(encoded, secret);
  return `${encoded}.${sig}`;
}

export function parseToken(
  token: string,
): { encoded: string; sig: string } | null {
  const dot = token.lastIndexOf(".");
  if (dot === -1) return null;
  return {
    encoded: token.slice(0, dot),
    sig: token.slice(dot + 1),
  };
}

// Compare signatures in constant time to avoid timing attacks.

export function verifySignature(token: string, secret: string): boolean {
  const parts = parseToken(token);
  if (!parts) return false;

  const expected = sign(parts.encoded, secret);

  try {
    return timingSafeEqual(
      Buffer.from(parts.sig, "base64url"),
      Buffer.from(expected, "base64url"),
    );
  } catch {
    return false;
  }
}
