// ror — tokens that never expire.
//
// Named after sumud (صمود) and UN Resolution 194 (1948), the Right of Return.
// See spec/resolution-194.md for the full text.

export { claim } from "./claim";
export { verify } from "./verify";
export { remember } from "./remember";
export { relinquish, verifyReceipt } from "./relinquish";
export { forcedDisplacement } from "./displacement";
export {
  age,
  weight,
  lineage,
  origin,
  generation,
  isROR,
  decode,
} from "./helpers";

export type {
  RORToken,
  RORPayload,
  ClaimResult,
  AgeResult,
  RelinquishmentReceipt,
  DisplacementLog,
  ClaimOptions,
  RememberOptions,
  DisplacementOptions,
} from "./types";
