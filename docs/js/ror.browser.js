/**
 * Browser build of ror — uses Web Crypto instead of Node crypto.
 * API is async where signing is involved. Tokens are compatible with the npm package.
 */
(function (global) {
  "use strict";

  const BASE_WEIGHT = 1.0;
  const AGE_FACTOR = 0.5;
  const GEN_FACTOR = 0.5;

  function toBase64Url(bytes) {
    let binary = "";
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function fromBase64Url(str) {
    let b64 = str.replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  function encodePayload(payload) {
    return toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  }

  function decodePayload(encoded) {
    try {
      const json = new TextDecoder().decode(fromBase64Url(encoded));
      return JSON.parse(json);
    } catch {
      return null;
    }
  }

  async function sign(encoded, secret) {
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const sig = await crypto.subtle.sign(
      "HMAC",
      key,
      new TextEncoder().encode(encoded),
    );
    return toBase64Url(new Uint8Array(sig));
  }

  function parseToken(token) {
    const dot = token.lastIndexOf(".");
    if (dot === -1) return null;
    return { encoded: token.slice(0, dot), sig: token.slice(dot + 1) };
  }

  function timingSafeEqual(a, b) {
    if (a.length !== b.length) return false;
    let out = 0;
    for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return out === 0;
  }

  async function verifySignature(token, secret) {
    const parts = parseToken(token);
    if (!parts) return false;
    const expected = await sign(parts.encoded, secret);
    return timingSafeEqual(parts.sig, expected);
  }

  async function buildToken(payload, secret) {
    const encoded = encodePayload(payload);
    const sig = await sign(encoded, secret);
    return `${encoded}.${sig}`;
  }

  function computeAge(iat, now = Date.now()) {
    const seconds = Math.floor(now / 1000 - iat);
    return {
      seconds,
      minutes: Math.floor(seconds / 60),
      hours: Math.floor(seconds / 3600),
      days: Math.floor(seconds / 86400),
      months: Math.floor(seconds / 2592000),
      years: Math.floor(seconds / 31536000),
    };
  }

  function computeWeight(payload, now = Date.now()) {
    const age = computeAge(payload.iat, now);
    const years = age.days / 365;
    const agePart = years * AGE_FACTOR;
    const genPart = (1 / (payload.generation + 1)) * GEN_FACTOR;
    return Math.round((BASE_WEIGHT + agePart + genPart) * 1000) / 1000;
  }

  function getPayload(token) {
    const parts = parseToken(token);
    if (!parts) return null;
    return decodePayload(parts.encoded);
  }

  const ROR = {
    async claim({ subject, origin, secret, data }) {
      if (!subject) throw new Error("ror: claim() requires a subject");
      if (!origin) throw new Error("ror: claim() requires an origin");
      if (!secret) throw new Error("ror: claim() requires a secret");

      const payload = {
        sub: subject,
        origin,
        iat: Math.floor(Date.now() / 1000),
        generation: 0,
        lineage: [subject],
        ror: true,
        ...(data ? { data } : {}),
      };

      return buildToken(payload, secret);
    },

    async verify(token, secret) {
      if (!token) return { valid: false, error: "ror: token is empty" };
      if (!secret) return { valid: false, error: "ror: secret is required" };

      if (!(await verifySignature(token, secret))) {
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
        issuedAt: new Date(payload.iat * 1000).toISOString(),
        data: payload.data,
        payload,
      };
    },

    async remember(parentToken, { subject, secret }) {
      if (!subject)
        throw new Error("ror: remember() requires a subject for the new holder");
      if (!secret)
        throw new Error("ror: remember() requires the secret to verify the parent token");

      if (!(await verifySignature(parentToken, secret))) {
        throw new Error(
          "ror: remember() — parent token has an invalid signature. Cannot pass an invalid claim.",
        );
      }

      const parts = parseToken(parentToken);
      if (!parts) throw new Error("ror: remember() — malformed parent token");

      const parent = decodePayload(parts.encoded);
      if (!parent) throw new Error("ror: remember() — could not decode parent token");
      if (!parent.ror) throw new Error("ror: remember() — parent is not a ROR token");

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
    },

    async relinquish(token, secret) {
      if (!secret) throw new Error("ror: relinquish() requires the secret");

      if (!(await verifySignature(token, secret))) {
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
        type: "relinquishment",
        subject: payload.sub,
        origin: payload.origin,
        generation: payload.generation,
        heldForDays: age.days,
        relinquishedAt: now,
      };

      const encoded = toBase64Url(
        new TextEncoder().encode(JSON.stringify(receiptData)),
      );
      const sig = await sign(encoded, secret);

      return { ...receiptData, sig };
    },

    async verifyReceipt(receipt, secret) {
      const { sig, ...data } = receipt;
      const encoded = toBase64Url(new TextEncoder().encode(JSON.stringify(data)));
      const expected = await sign(encoded, secret);
      return timingSafeEqual(sig, expected);
    },

    forcedDisplacement(token, { authority, reason }) {
      if (!authority)
        throw new Error("ror: forcedDisplacement() requires an authority");

      const payload = getPayload(token);
      const now = Math.floor(Date.now() / 1000);
      const age = payload ? computeAge(payload.iat) : null;

      const log = {
        type: "forced_displacement",
        subject: payload?.sub ?? "unknown",
        origin: payload?.origin ?? "unknown",
        generation: payload?.generation ?? 0,
        heldForDays: age?.days ?? 0,
        authority,
        ...(reason ? { reason } : {}),
        displacedAt: now,
      };

      const message = [
        "ror: forcedDisplacement() was called.",
        `Subject '${log.subject}' held this claim for ${log.heldForDays} day(s).`,
        `Origin: ${log.origin}`,
        `Revoked by: ${log.authority}`,
        reason ? `Reason: ${reason}` : null,
        "The holder did not surrender it voluntarily.",
      ]
        .filter(Boolean)
        .join("\n");

      console.warn(message);
      return { log, message };
    },

    age(token) {
      const payload = getPayload(token);
      if (!payload) return null;
      return computeAge(payload.iat);
    },

    weight(token) {
      const payload = getPayload(token);
      if (!payload) return null;
      return computeWeight(payload);
    },

    lineage(token) {
      const payload = getPayload(token);
      return payload?.lineage ?? [];
    },

    origin(token) {
      const payload = getPayload(token);
      return payload?.origin ?? null;
    },

    generation(token) {
      const payload = getPayload(token);
      return payload?.generation ?? null;
    },

    isROR(token) {
      const payload = getPayload(token);
      return payload?.ror === true;
    },

    decode(token) {
      return getPayload(token);
    },
  };

  global.ROR = ROR;
})(typeof window !== "undefined" ? window : globalThis);
