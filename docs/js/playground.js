(function () {
  "use strict";

  let lastToken = "";

  const $ = (id) => document.getElementById(id);

  function getSecret() {
    const secret = $("secret").value.trim();
    if (!secret) throw new Error("Secret is required.");
    return secret;
  }

  function showOutput(el, data, type) {
    el.classList.remove("empty", "error", "success");
    if (type === "error") el.classList.add("error");
    else if (type === "success") el.classList.add("success");
    el.textContent =
      typeof data === "string" ? data : JSON.stringify(data, null, 2);
  }

  function showError(el, err) {
    showOutput(el, err instanceof Error ? err.message : String(err), "error");
  }

  async function copyText(text) {
    await navigator.clipboard.writeText(text);
  }

  function parseOptionalJson(raw) {
    const trimmed = raw.trim();
    if (!trimmed) return undefined;
    return JSON.parse(trimmed);
  }

  function renderVerifyStats(result) {
    const stats = $("verify-stats");
    if (!result.valid) {
      stats.hidden = true;
      return;
    }

    stats.hidden = false;
    stats.innerHTML = `
      <div class="stat">
        <div class="stat-value">${result.valid ? "valid" : "invalid"}</div>
        <div class="stat-label">status</div>
      </div>
      <div class="stat">
        <div class="stat-value">${result.generation ?? "—"}</div>
        <div class="stat-label">generation</div>
      </div>
      <div class="stat">
        <div class="stat-value">${result.weight ?? "—"}</div>
        <div class="stat-label">weight</div>
      </div>
      <div class="stat">
        <div class="stat-value">${result.age?.days ?? 0}d</div>
        <div class="stat-label">age</div>
      </div>
    `;
  }

  // Tabs
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
      document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
      tab.classList.add("active");
      $("panel-" + tab.dataset.tab).classList.add("active");
    });
  });

  // Claim
  $("btn-claim").addEventListener("click", async () => {
    const output = $("claim-output");
    const tokenEl = $("claim-token");
    try {
      const data = parseOptionalJson($("claim-data").value);
      const token = await ROR.claim({
        subject: $("claim-subject").value.trim(),
        origin: $("claim-origin").value.trim(),
        secret: getSecret(),
        data,
      });

      lastToken = token;
      tokenEl.hidden = false;
      tokenEl.textContent = token;
      $("btn-copy-claim").disabled = false;

      const result = await ROR.verify(token, getSecret());
      showOutput(output, result, "success");
    } catch (err) {
      tokenEl.hidden = true;
      $("btn-copy-claim").disabled = true;
      showError(output, err);
    }
  });

  $("btn-copy-claim").addEventListener("click", async () => {
    if (lastToken) await copyText(lastToken);
  });

  // Verify
  $("btn-verify").addEventListener("click", async () => {
    const output = $("verify-output");
    try {
      const token = $("verify-token").value.trim();
      if (!token) throw new Error("Paste a token to verify.");

      const result = await ROR.verify(token, getSecret());
      renderVerifyStats(result);
      showOutput(output, result, result.valid ? "success" : "error");
    } catch (err) {
      $("verify-stats").hidden = true;
      showError(output, err);
    }
  });

  $("btn-use-last").addEventListener("click", () => {
    if (lastToken) {
      $("verify-token").value = lastToken;
    } else {
      showOutput($("verify-output"), "Create a claim first, or paste a token.", "error");
    }
  });

  // Remember
  let lastChildToken = "";

  $("btn-remember").addEventListener("click", async () => {
    const output = $("remember-output");
    const tokenEl = $("remember-token");
    try {
      const parent = $("remember-parent").value.trim();
      if (!parent) throw new Error("Parent token is required.");

      const child = await ROR.remember(parent, {
        subject: $("remember-subject").value.trim(),
        secret: getSecret(),
      });

      lastToken = child;
      lastChildToken = child;
      tokenEl.hidden = false;
      tokenEl.textContent = child;
      $("btn-copy-child").disabled = false;

      const result = await ROR.verify(child, getSecret());
      showOutput(output, result, "success");
    } catch (err) {
      tokenEl.hidden = true;
      $("btn-copy-child").disabled = true;
      showError(output, err);
    }
  });

  $("btn-copy-child").addEventListener("click", async () => {
    if (lastChildToken) await copyText(lastChildToken);
  });

  // Relinquish
  $("btn-relinquish").addEventListener("click", async () => {
    const output = $("relinquish-output");
    try {
      const token = $("relinquish-token").value.trim();
      if (!token) throw new Error("Token is required.");

      const receipt = await ROR.relinquish(token, getSecret());
      const valid = await ROR.verifyReceipt(receipt, getSecret());

      showOutput(
        output,
        { receipt, verifyReceipt: valid },
        "success",
      );
    } catch (err) {
      showError(output, err);
    }
  });

  $("btn-displace").addEventListener("click", () => {
    const output = $("relinquish-output");
    try {
      const token = $("relinquish-token").value.trim();
      if (!token) throw new Error("Token is required.");

      const { log, message } = ROR.forcedDisplacement(token, {
        authority: "playground",
        reason: "demo revocation",
      });

      showOutput(output, { log, warning: message }, "error");
    } catch (err) {
      showError(output, err);
    }
  });

  // Decode
  $("btn-decode").addEventListener("click", () => {
    const output = $("decode-output");
    try {
      const token = $("decode-token").value.trim();
      if (!token) throw new Error("Token is required.");

      const payload = ROR.decode(token);
      if (!payload) throw new Error("Could not decode token.");

      const info = {
        isROR: ROR.isROR(token),
        origin: ROR.origin(token),
        generation: ROR.generation(token),
        lineage: ROR.lineage(token),
        age: ROR.age(token),
        weight: ROR.weight(token),
        payload,
      };

      showOutput(output, info, "success");
    } catch (err) {
      showError(output, err);
    }
  });

  // Pre-fill remember tab when switching with a token
  document.querySelector('[data-tab="remember"]').addEventListener("click", () => {
    if (lastToken && !$("remember-parent").value.trim()) {
      $("remember-parent").value = lastToken;
    }
  });

  document.querySelector('[data-tab="relinquish"]').addEventListener("click", () => {
    if (lastToken && !$("relinquish-token").value.trim()) {
      $("relinquish-token").value = lastToken;
    }
  });
})();
