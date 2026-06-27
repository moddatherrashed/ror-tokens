import {
  claim,
  verify,
  remember,
  relinquish,
  verifyReceipt,
  forcedDisplacement,
  age,
  weight,
  lineage,
  origin,
  generation,
  isROR,
  decode,
} from "./index";

const SECRET = "test-secret-do-not-use-in-production";
let passed = 0;
let failed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    console.log(`  pass: ${name}`);
    passed++;
  } catch (err) {
    console.error(`  fail: ${name}`);
    console.error(`    ${(err as Error).message}`);
    failed++;
  }
}

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

function assertEqual<T>(a: T, b: T, message?: string) {
  if (a !== b)
    throw new Error(
      message ?? `Expected ${JSON.stringify(a)} to equal ${JSON.stringify(b)}`,
    );
}

// claim()
console.log("\nclaim()");

test("produces a non-empty token string", () => {
  const token = claim({ subject: "user-1", origin: "app", secret: SECRET });
  assert(
    typeof token === "string" && token.length > 0,
    "token should be a non-empty string",
  );
});

test("token contains two parts separated by a dot", () => {
  const token = claim({ subject: "user-1", origin: "app", secret: SECRET });
  const parts = token.split(".");
  assert(
    parts.length === 2,
    "token should have exactly 2 parts: payload.signature",
  );
});

test("produced token has no exp field", () => {
  const token = claim({ subject: "user-1", origin: "app", secret: SECRET });
  const payload = decode(token);
  assert(payload !== null, "should decode");
  assert(!("exp" in (payload as object)), "token must NOT have an exp field");
});

test("isROR() returns true for a ROR token", () => {
  const token = claim({ subject: "user-1", origin: "app", secret: SECRET });
  assert(isROR(token), "isROR() should return true");
});

test("throws if subject is missing", () => {
  let threw = false;
  try {
    claim({ subject: "", origin: "app", secret: SECRET });
  } catch {
    threw = true;
  }
  assert(threw, "should throw if subject is empty");
});

test("throws if origin is missing", () => {
  let threw = false;
  try {
    claim({ subject: "user-1", origin: "", secret: SECRET });
  } catch {
    threw = true;
  }
  assert(threw, "should throw if origin is empty");
});

test("carries optional data payload", () => {
  const token = claim({
    subject: "user-1",
    origin: "app",
    secret: SECRET,
    data: { role: "admin" },
  });
  const payload = decode(token);
  assertEqual(
    (payload?.data as any)?.role,
    "admin",
    "data.role should be admin",
  );
});

// verify()
console.log("\nverify()");

test("returns valid: true for a valid token", () => {
  const token = claim({ subject: "user-1", origin: "app", secret: SECRET });
  const result = verify(token, SECRET);
  assert(result.valid, "verify() should return valid: true");
});

test("returns subject, origin, generation, lineage", () => {
  const token = claim({ subject: "user-1", origin: "haifa", secret: SECRET });
  const result = verify(token, SECRET);
  assertEqual(result.subject, "user-1", "subject");
  assertEqual(result.origin, "haifa", "origin");
  assertEqual(
    result.generation,
    0,
    "generation should be 0 for original holder",
  );
  assert(
    Array.isArray(result.lineage) && result.lineage![0] === "user-1",
    "lineage",
  );
});

test("returns valid: false for tampered token", () => {
  const token = claim({ subject: "user-1", origin: "app", secret: SECRET });
  const tampered = token.slice(0, -4) + "xxxx";
  const result = verify(tampered, SECRET);
  assert(!result.valid, "tampered token should be invalid");
});

test("returns valid: false for wrong secret", () => {
  const token = claim({ subject: "user-1", origin: "app", secret: SECRET });
  const result = verify(token, "wrong-secret");
  assert(!result.valid, "wrong secret should fail");
});

test("returns age with days field", () => {
  const token = claim({ subject: "user-1", origin: "app", secret: SECRET });
  const result = verify(token, SECRET);
  assert(result.age !== undefined, "age should be present");
  assert(typeof result.age!.days === "number", "age.days should be a number");
});

test("returns weight >= 1.0", () => {
  const token = claim({ subject: "user-1", origin: "app", secret: SECRET });
  const result = verify(token, SECRET);
  assert(
    result.weight !== undefined && result.weight >= 1.0,
    "weight should be >= 1.0",
  );
});

test("returns issuedAt as a Date", () => {
  const token = claim({ subject: "user-1", origin: "app", secret: SECRET });
  const result = verify(token, SECRET);
  assert(result.issuedAt instanceof Date, "issuedAt should be a Date");
});

// remember()
console.log("\nremember()");

test("increments generation by 1", () => {
  const parent = claim({ subject: "user-1", origin: "app", secret: SECRET });
  const child = remember(parent, { subject: "user-2", secret: SECRET });
  const result = verify(child, SECRET);
  assertEqual(result.generation, 1, "child generation should be 1");
});

test("appends subject to lineage", () => {
  const parent = claim({ subject: "user-1", origin: "app", secret: SECRET });
  const child = remember(parent, { subject: "user-2", secret: SECRET });
  const result = verify(child, SECRET);
  assert(!!result.lineage?.includes("user-1"), "lineage should contain parent");
  assert(!!result.lineage?.includes("user-2"), "lineage should contain child");
  assertEqual(result.lineage?.length, 2, "lineage should have 2 entries");
});

test("preserves origin through generations", () => {
  const parent = claim({ subject: "user-1", origin: "haifa", secret: SECRET });
  const child = remember(parent, { subject: "user-2", secret: SECRET });
  const grand = remember(child, { subject: "user-3", secret: SECRET });
  assertEqual(
    verify(grand, SECRET).origin,
    "haifa",
    "origin must never change",
  );
});

test("three-generation lineage", () => {
  const g0 = claim({ subject: "founder", origin: "app", secret: SECRET });
  const g1 = remember(g0, { subject: "child", secret: SECRET });
  const g2 = remember(g1, { subject: "grandchild", secret: SECRET });
  const result = verify(g2, SECRET);
  assertEqual(result.generation, 2, "grandchild generation should be 2");
  assertEqual(result.lineage?.length, 3, "lineage should have 3 entries");
});

test("throws if parent token is tampered", () => {
  const parent = claim({ subject: "user-1", origin: "app", secret: SECRET });
  const tampered = parent.slice(0, -4) + "xxxx";
  let threw = false;
  try {
    remember(tampered, { subject: "user-2", secret: SECRET });
  } catch {
    threw = true;
  }
  assert(threw, "should throw if parent is tampered");
});

// weight()
console.log("\nweight()");

test("returns 1.0-range for a fresh token", () => {
  const token = claim({ subject: "user-1", origin: "app", secret: SECRET });
  const w = weight(token);
  assert(
    w !== null && w >= 1.0 && w < 2.0,
    `fresh token weight should be ~1.0, got ${w}`,
  );
});

test("generation-0 weighs more than generation-1 at same age", () => {
  const parent = claim({ subject: "user-1", origin: "app", secret: SECRET });
  const child = remember(parent, { subject: "user-2", secret: SECRET });
  const wP = weight(parent)!;
  const wC = weight(child)!;
  assert(
    (wP ?? 0) > (wC ?? 0),
    `generation-0 (${wP}) should outweigh generation-1 (${wC})`,
  );
});

test("simulated old token weighs more than fresh token", () => {
  // build a token with an iat from one year ago
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { buildToken } = require("./crypto");
  const oneYearAgo = Math.floor(Date.now() / 1000) - 365 * 86400;
  const oldToken = buildToken(
    {
      sub: "user-1",
      origin: "app",
      iat: oneYearAgo,
      generation: 0,
      lineage: ["user-1"],
      ror: true,
    },
    SECRET,
  );
  const fresh = claim({ subject: "user-1", origin: "app", secret: SECRET });
  assert(weight(oldToken)! > weight(fresh)!, "older token should weigh more");
});

// relinquish()
console.log("\nrelinquish()");

test("produces a receipt with correct subject", () => {
  const token = claim({ subject: "user-1", origin: "haifa", secret: SECRET });
  const receipt = relinquish(token, SECRET);
  assertEqual(receipt.subject, "user-1", "receipt subject should match");
  assertEqual(receipt.origin, "haifa", "receipt origin should match");
  assertEqual(receipt.type, "relinquishment", "receipt type");
});

test("receipt is verifiable", () => {
  const token = claim({ subject: "user-1", origin: "app", secret: SECRET });
  const receipt = relinquish(token, SECRET);
  assert(verifyReceipt(receipt, SECRET), "receipt should verify correctly");
});

test("tampered receipt fails verification", () => {
  const token = claim({ subject: "user-1", origin: "app", secret: SECRET });
  const receipt = relinquish(token, SECRET);
  const tampered = { ...receipt, subject: "hacker", sig: receipt.sig };
  assert(!verifyReceipt(tampered, SECRET), "tampered receipt should fail");
});

// forcedDisplacement()
console.log("\nforcedDisplacement()");

test("returns a displacement log", () => {
  const token = claim({ subject: "user-1", origin: "haifa", secret: SECRET });
  const log = forcedDisplacement(token, {
    authority: "test-server",
    reason: "unit test",
  });
  assertEqual(log.type, "forced_displacement", "log type");
  assertEqual(log.subject, "user-1", "log subject");
  assertEqual(log.authority, "test-server", "log authority");
});

test("log includes heldForDays", () => {
  const token = claim({ subject: "user-1", origin: "app", secret: SECRET });
  const log = forcedDisplacement(token, { authority: "server" });
  assert(typeof log.heldForDays === "number", "heldForDays should be a number");
});

// helpers
console.log("\nhelpers");

test("origin() returns correct origin", () => {
  const token = claim({ subject: "user-1", origin: "yaffa", secret: SECRET });
  assertEqual(origin(token), "yaffa", "origin should be yaffa");
});

test("lineage() returns array", () => {
  const token = claim({ subject: "user-1", origin: "app", secret: SECRET });
  const l = lineage(token);
  assert(
    Array.isArray(l) && l[0] === "user-1",
    "lineage should contain subject",
  );
});

test("generation() returns 0 for original", () => {
  const token = claim({ subject: "user-1", origin: "app", secret: SECRET });
  assertEqual(generation(token), 0, "generation should be 0");
});

test("age() returns object with days", () => {
  const token = claim({ subject: "user-1", origin: "app", secret: SECRET });
  const a = age(token);
  assert(a !== null && typeof a.days === "number", "age should have days");
});

test("isROR() returns false for random string", () => {
  assert(!isROR("not.atoken"), "random string should not be ROR");
});

console.log(`\n${passed} passed${failed > 0 ? `, ${failed} failed` : ""}\n`);

if (failed > 0) process.exit(1);
