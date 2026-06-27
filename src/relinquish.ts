import { RORToken, RelinquishmentReceipt } from "./types";
import { timingSafeEqual } from "crypto";
import {
  verifySignature,
  parseToken,
  decodePayload,
  sign,
} from "./crypto";
import { computeAge } from "./weight";

// Voluntary surrender. Only someone holding a valid token can do this.
// Returns a signed receipt you can verify later with verifyReceipt().

export function relinquish(
  token: RORToken,
  secret: string,
): RelinquishmentReceipt {
  if (!secret) throw new Error("ror: relinquish() requires the secret");

  if (!verifySignature(token, secret)) {
    throw new Error(
      "ror: relinquish() — invalid token signature. Cannot relinquish an invalid claim.",
    );
  }

  const parts = parseToken(token);
  if (!parts) throw new Error("ror: relinquish() — malformed token");

  const payload = decodePayload(parts.encoded);
  if (!payload) throw new Error("ror: relinquish() — could not decode token");

  if (!payload.ror) throw new Error("ror: relinquish() — not a ROR token");

  const age = computeAge(payload.iat);
  const now = Math.floor(Date.now() / 1000);

  const receiptData = {
    type: "relinquishment" as const,
    subject: payload.sub,
    origin: payload.origin,
    generation: payload.generation,
    heldForDays: age.days,
    relinquishedAt: now,
  };

  const encoded = Buffer.from(JSON.stringify(receiptData), "utf8").toString(
    "base64url",
  );
  const sig = sign(encoded, secret);

  return { ...receiptData, sig };
}

export function verifyReceipt(
  receipt: RelinquishmentReceipt,
  secret: string,
): boolean {
  const { sig, ...data } = receipt;
  const encoded = Buffer.from(JSON.stringify(data), "utf8").toString(
    "base64url",
  );
  const expected = sign(encoded, secret);
  try {
    return timingSafeEqual(
      Buffer.from(sig, "base64url"),
      Buffer.from(expected, "base64url"),
    );
  } catch {
    return false;
  }
}
