import { RORToken, RORPayload, ClaimOptions } from "./types";
import { buildToken } from "./crypto";

// Issue a new token. Signed with HMAC-SHA256, no expiry field.

export function claim(options: ClaimOptions): RORToken {
  const { subject, origin, secret, data } = options;

  if (!subject) throw new Error("ror: claim() requires a subject");
  if (!origin) throw new Error("ror: claim() requires an origin");
  if (!secret) throw new Error("ror: claim() requires a secret");

  const payload: RORPayload = {
    sub: subject,
    origin,
    iat: Math.floor(Date.now() / 1000),
    generation: 0,
    lineage: [subject],
    ror: true,
    ...(data ? { data } : {}),
  };

  return buildToken(payload, secret);
}
