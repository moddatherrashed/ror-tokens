import { RORToken, RememberOptions } from "./types";
import {
  verifySignature,
  parseToken,
  decodePayload,
  buildToken,
} from "./crypto";

// Pass a claim to the next holder. The child keeps the same origin and grows
// the lineage. Generation goes up by one. Parent must have a valid signature.

export function remember(
  parentToken: RORToken,
  options: RememberOptions,
): RORToken {
  const { subject, secret } = options;

  if (!subject)
    throw new Error("ror: remember() requires a subject for the new holder");
  if (!secret)
    throw new Error(
      "ror: remember() requires the secret to verify the parent token",
    );

  if (!verifySignature(parentToken, secret)) {
    throw new Error(
      "ror: remember() — parent token has an invalid signature. Cannot pass an invalid claim.",
    );
  }

  const parts = parseToken(parentToken);
  if (!parts) throw new Error("ror: remember() — malformed parent token");

  const parent = decodePayload(parts.encoded);
  if (!parent)
    throw new Error("ror: remember() — could not decode parent token");

  if (!parent.ror)
    throw new Error("ror: remember() — parent is not a ROR token");

  return buildToken(
    {
      sub: subject,
      origin: parent.origin,
      iat: Math.floor(Date.now() / 1000),
      generation: parent.generation + 1,
      lineage: [...parent.lineage, subject],
      ror: true,
      ...(parent.data ? { data: parent.data } : {}),
    },
    secret,
  );
}
