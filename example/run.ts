import {
  claim,
  verify,
  remember,
  relinquish,
  verifyReceipt,
  weight,
} from "ror-tokens";

const secret = process.env.APP_SECRET ?? "dev-only-do-not-ship-this";

function section(title: string) {
  console.log("\n" + title);
  console.log("-".repeat(title.length));
}

section("partner key");
// Acme signed up in 2024. We never got around to building key rotation.

const acme = claim({
  subject: "partner:acme-corp",
  origin: "billing.internal",
  secret,
  data: { plan: "enterprise" },
});

let result = verify(acme, secret);
console.log("subject:  ", result.subject);
console.log("weight:   ", result.weight, "(gen-0 floor is 1.5)");
console.log("rate cap: ", Math.floor((result.weight ?? 1) * 1000), "req/hr");

section("family plan handoff");

const parent = claim({
  subject: "user:lea",
  origin: "family-plan",
  secret,
});

const kid = remember(parent, {
  subject: "user:malik",
  secret,
});

result = verify(kid, secret);
console.log("generation:", result.generation);
console.log("lineage:   ", result.lineage?.join(" → "));
console.log("origin:    ", result.origin, "(unchanged after remember)");
console.log("weights:   ", "lea", weight(parent), " malik", weight(kid));

section("voluntary logout");

const temp = claim({
  subject: "user:temp-demo",
  origin: "family-plan",
  secret,
});

const receipt = relinquish(temp, secret);
const days = receipt.heldForDays;

console.log("subject:   ", receipt.subject);
console.log(
  "held for:  ",
  days === 0 ? "less than a day (token was just created)" : `${days} days`,
);
console.log("receipt ok:", verifyReceipt(receipt, secret));

section("wrong secret");

const bad = verify(acme, "some-other-secret");
console.log("valid:", bad.valid);
console.log("error:", bad.error);
