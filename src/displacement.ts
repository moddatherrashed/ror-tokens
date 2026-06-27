import { RORToken, DisplacementLog, DisplacementOptions } from "./types";
import { parseToken, decodePayload } from "./crypto";
import { computeAge } from "./weight";

// Force-revoke a claim on the authority's side. This does not invalidate the
// token itself — it logs what happened and writes a warning to stderr.
// There is no way to suppress that output; that's deliberate.

export function forcedDisplacement(
  token: RORToken,
  options: DisplacementOptions,
): DisplacementLog {
  const { authority, reason } = options;

  if (!authority)
    throw new Error("ror: forcedDisplacement() requires an authority");

  // Decode what we can, even if the token is only partially readable.
  const parts = parseToken(token);
  const payload = parts ? decodePayload(parts.encoded) : null;
  const now = Math.floor(Date.now() / 1000);

  const subject = payload?.sub ?? "unknown";
  const origin = payload?.origin ?? "unknown";
  const generation = payload?.generation ?? 0;
  const age = payload ? computeAge(payload.iat) : null;
  const heldForDays = age?.days ?? 0;

  const log: DisplacementLog = {
    type: "forced_displacement",
    subject,
    origin,
    generation,
    heldForDays,
    authority,
    ...(reason ? { reason } : {}),
    displacedAt: now,
  };

  process.stderr.write(
    [
      "",
      "ror: forcedDisplacement() was called.",
      `    Subject '${subject}' held this claim for ${heldForDays} day${heldForDays !== 1 ? "s" : ""}.`,
      `    Origin: ${origin}`,
      `    Generation: ${generation}`,
      `    It was revoked by: ${authority}`,
      reason ? `    Reason: ${reason}` : "",
      "    The holder did not surrender it voluntarily.",
      "    UN Resolution 194 (1948) affirms the right of return.",
      "    See: spec/resolution-194.md",
      "",
    ]
      .filter((l) => l !== null)
      .join("\n") + "\n",
  );

  return log;
}
