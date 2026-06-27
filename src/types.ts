// Payload shape — JSON, base64-encoded, then signed. No exp field by design.

export interface RORPayload {
  sub: string; // current holder
  origin: string; // where the claim was first issued
  iat: number; // issued-at, unix seconds
  generation: number; // 0 = original holder, 1 = child, 2 = grandchild...
  lineage: string[]; // every subject who has held this claim
  ror: true; // distinguishes ROR tokens from JWTs
  data?: Record<string, unknown>;
}

// Signed token: base64(payload).signature

export type RORToken = string;

export interface ClaimResult {
  valid: boolean;
  subject?: string;
  origin?: string;
  generation?: number;
  lineage?: string[];
  age?: AgeResult;
  weight?: number;
  issuedAt?: Date;
  data?: Record<string, unknown>;
  error?: string;
}

export interface AgeResult {
  seconds: number;
  minutes: number;
  hours: number;
  days: number;
  months: number;
  years: number;
}

// Signed proof that the holder gave up their claim on their own.

export interface RelinquishmentReceipt {
  type: "relinquishment";
  subject: string;
  origin: string;
  generation: number;
  heldForDays: number;
  relinquishedAt: number;
  sig: string;
}

// Returned by forcedDisplacement(). Also written to stderr.

export interface DisplacementLog {
  type: "forced_displacement";
  subject: string;
  origin: string;
  generation: number;
  heldForDays: number;
  authority: string;
  reason?: string;
  displacedAt: number;
}

export interface ClaimOptions {
  subject: string;
  origin: string;
  secret: string;
  data?: Record<string, unknown>;
}

export interface RememberOptions {
  subject: string;
  secret: string;
}

export interface DisplacementOptions {
  authority: string;
  reason?: string;
}
