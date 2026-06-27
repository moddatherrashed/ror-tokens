import { RORToken, ClaimResult } from "./types";
import { verifySignature, parseToken, decodePayload } from "./crypto";
import { computeAge, computeWeight } from "./weight";

// Check the signature and return the decoded payload.
// There is no expiry check — a valid token stays valid until the secret changes.

export function verify(token: RORToken, secret: string): ClaimResult {
  if (!token) return { valid: false, error: "ror: token is empty" };
  if (!secret) return { valid: false, error: "ror: secret is required" };

  if (!verifySignature(token, secret)) {
    return {
      valid: false,
      error: "ror: invalid signature — token may have been tampered with",
    };
  }

  const parts = parseToken(token);
  if (!parts) return { valid: false, error: "ror: malformed token" };

  const payload = decodePayload(parts.encoded);
  if (!payload) return { valid: false, error: "ror: could not decode payload" };

  if (!payload.ror) {
    return {
      valid: false,
      error: "ror: this is not a ROR token (missing ror: true field)",
    };
  }

  const age = computeAge(payload.iat);
  const weight = computeWeight(payload);

  return {
    valid: true,
    subject: payload.sub,
    origin: payload.origin,
    generation: payload.generation,
    lineage: payload.lineage,
    age,
    weight,
    issuedAt: new Date(payload.iat * 1000),
    data: payload.data,
  };
}
