import { RORPayload, AgeResult } from "./types";

export function computeAge(iat: number, now = Date.now()): AgeResult {
  const seconds = Math.floor(now / 1000 - iat);
  return {
    seconds,
    minutes: Math.floor(seconds / 60),
    hours: Math.floor(seconds / 3600),
    days: Math.floor(seconds / 86_400),
    months: Math.floor(seconds / 2_592_000), // rough 30-day months
    years: Math.floor(seconds / 31_536_000), // rough 365-day years
  };
}

// weight = 1.0 + (years held * 0.5) + (1 / (generation + 1) * 0.5)
//
// Older claims weigh more. Original holders weigh more than inheritors.
// Example: gen 0 after 1 year ~ 1.50, gen 1 after 1 year ~ 1.25.

const BASE_WEIGHT = 1.0;
const AGE_FACTOR = 0.5;
const GEN_FACTOR = 0.5;

export function computeWeight(payload: RORPayload, now = Date.now()): number {
  const age = computeAge(payload.iat, now);
  const years = age.days / 365;

  const agePart = years * AGE_FACTOR;
  const genPart = (1 / (payload.generation + 1)) * GEN_FACTOR;

  return Math.round((BASE_WEIGHT + agePart + genPart) * 1000) / 1000;
}
