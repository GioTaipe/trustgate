/**
 * Gemini AI Service — Trust Score Orchestrator
 *
 * Analiza señales de las 3 APIs Nokia NaC y genera:
 *   - Trust Score 0–100
 *   - Nivel de riesgo (HIGH/MEDIUM/LOW/CRITICAL)
 *   - Explicación en lenguaje natural
 *   - Array de señales detalladas
 */

import { getGeminiModel } from "../config/gemini";
import type { NetworkApiResults, TrustAnalysis, TrustSignal } from "../types";

// ─── Prompt Builder ───────────────────────────────────────────────────────────

function buildPrompt(phone: string, r: NetworkApiResults, context: string): string {
  // API 1 — KYC Match
  let kycStatus: string;
  if (r.kycMatch) {
    const fields = Object.entries(r.kycMatch)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => `${k}=${v}`)
      .join(", ");
    const vals     = Object.values(r.kycMatch).filter(v => v !== undefined);
    const allMatch = vals.length > 0 && vals.every(v => v === "true");
    const noMatch  = vals.length > 0 && vals.every(v => v === "false");
    kycStatus = fields
      ? `${allMatch ? "ALL_MATCH" : noMatch ? "NO_MATCH" : "PARTIAL_MATCH"} (${fields})`
      : "NO_FIELDS_PROVIDED";
  } else {
    kycStatus = `UNAVAILABLE: ${r.errors.kycMatch ?? "error"}`;
  }

  // API 2 — SIM Swap
  const simStatus = r.simSwap
    ? `${r.simSwap.swapped ? "SWAPPED_RECENTLY" : "NOT_SWAPPED"}${
        r.simSwap.latestSimChange ? ` lastChange=${r.simSwap.latestSimChange}` : ""}`
    : `UNAVAILABLE: ${r.errors.simSwap ?? "error"}`;

  // API 3 — Number Verification
  const numStatus = r.numberVerify
    ? `${r.numberVerify.devicePhoneNumberVerified ? "ACTIVE" : "INACTIVE"} connectivity=${
        r.numberVerify.connectivityStatus} reachable=${r.numberVerify.reachable} via=${
        (r.numberVerify.connectivity ?? []).join("+") || "none"}`
    : `UNAVAILABLE: ${r.errors.numberVerify ?? "error"}`;

  return `You are a telecom identity fraud detection system. Analyze the following signals and return a JSON trust score.

Phone: ${phone}
Context: ${context || "identity verification"}

Signal 1 - KYC Match (operator data vs provided identity): ${kycStatus}
Signal 2 - SIM Swap (recent SIM card replacement = fraud risk): ${simStatus}
Signal 3 - Number Verification (device active on network): ${numStatus}

Scoring:
- SIM SWAPPED_RECENTLY: subtract 35 points, status=FAIL
- KYC NO_MATCH: subtract 30 points, status=FAIL
- KYC PARTIAL_MATCH: subtract 15 points, status=WARN
- KYC NO_FIELDS_PROVIDED: subtract 5 points, status=WARN
- Number INACTIVE: subtract 25 points, status=FAIL
- Number ACTIVE with SMS only (no DATA): subtract 10 points, status=WARN
- Number ACTIVE with DATA: no deduction, status=PASS
- All signals ok: status=PASS

Start from 100 and apply deductions. Clamp between 0 and 100.
Level: HIGH=80-100, MEDIUM=50-79, LOW=20-49, CRITICAL=0-19.

Return ONLY this JSON (no markdown, no extra text):
{"score":NUMBER,"level":"LEVEL","explanation":"2-3 sentences explaining the assessment","signals":[{"name":"KYC Match","status":"STATUS","weight":0.40,"detail":"detail text"},{"name":"SIM Swap","status":"STATUS","weight":0.35,"detail":"detail text"},{"name":"Number Verification","status":"STATUS","weight":0.25,"detail":"detail text"}],"recommendation":"APPROVE/REVIEW/REJECT reason"}`;
}

// Prompt de reintento aún más simple si el primero falla
function buildSimplePrompt(phone: string, r: NetworkApiResults, context: string): string {
  const simSwapped   = r.simSwap?.swapped ?? null;
  const kycNoMatch   = r.kycMatch
    ? Object.values(r.kycMatch).filter(v => v !== undefined).every(v => v === "false")
    : null;
  const numActive    = r.numberVerify?.devicePhoneNumberVerified ?? null;
  const numDataOnly  = (r.numberVerify?.connectivity ?? []).includes("DATA");

  let score = 100;
  if (simSwapped === true)  score -= 35;
  if (kycNoMatch === true)  score -= 30;
  if (numActive === false)  score -= 25;
  else if (!numDataOnly)    score -= 10;
  score = Math.max(0, score);

  return `Generate a JSON trust score for phone ${phone} used for ${context}.

Signals collected:
- SIM recently swapped: ${simSwapped === null ? "unknown" : simSwapped}
- KYC identity fields match operator: ${kycNoMatch === null ? "unknown" : !kycNoMatch}
- Device active on network: ${numActive === null ? "unknown" : numActive}

Calculated score: ${score}

Return ONLY valid JSON:
{"score":${score},"level":"${score >= 80 ? "HIGH" : score >= 50 ? "MEDIUM" : score >= 20 ? "LOW" : "CRITICAL"}","explanation":"Fraud risk assessment based on telecom network signals.","signals":[{"name":"KYC Match","status":"${kycNoMatch ? "FAIL" : kycNoMatch === false ? "PASS" : "UNKNOWN"}","weight":0.40,"detail":"Identity verification against operator records"},{"name":"SIM Swap","status":"${simSwapped ? "FAIL" : simSwapped === false ? "PASS" : "UNKNOWN"}","weight":0.35,"detail":"SIM card swap detection"},{"name":"Number Verification","status":"${numActive ? (numDataOnly ? "PASS" : "WARN") : "FAIL"}","weight":0.25,"detail":"Device network connectivity check"}],"recommendation":"${score >= 80 ? "APPROVE" : score >= 50 ? "REVIEW" : "REJECT"} based on telecom signals"}`;
}

// ─── Gemini Orchestrator ──────────────────────────────────────────────────────

export async function generateTrustAnalysis(
  phoneNumber: string,
  networkResults: NetworkApiResults,
  context: string,
  processingTimeMs: number
): Promise<TrustAnalysis> {
  const model  = getGeminiModel();
  const prompt = buildPrompt(phoneNumber, networkResults, context);

  let raw: string;
  try {
    const result = await model.generateContent(prompt);
    const candidate = result.response.candidates?.[0];
    const finishReason = candidate?.finishReason;
    console.log("[Gemini] finishReason:", finishReason);
    console.log("[Gemini] safetyRatings:", JSON.stringify(candidate?.safetyRatings ?? []));

    raw = result.response.text().trim();
    console.log("[Gemini] Raw response (first 400):", raw.slice(0, 400) || "(EMPTY)");

    // Si la respuesta está vacía (blocked/safety), probar con el prompt simplificado
    if (!raw) {
      console.warn("[Gemini] Empty response — retrying with simplified prompt");
      const simplePrompt = buildSimplePrompt(phoneNumber, networkResults, context);
      const retry = await model.generateContent(simplePrompt);
      raw = retry.response.text().trim();
      console.log("[Gemini] Retry response (first 400):", raw.slice(0, 400) || "(STILL EMPTY)");
    }
  } catch (err) {
    console.error("[Gemini] API call failed:", err instanceof Error ? err.message : String(err));
    return buildFallback(networkResults, processingTimeMs);
  }

  // Extrae el primer objeto JSON del response, sea cual sea el formato
  const jsonMatch = raw.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    console.error("[Gemini] No JSON found in response:", raw.slice(0, 200));
    return buildFallback(networkResults, processingTimeMs);
  }

  let parsed: Omit<TrustAnalysis, "color" | "processingTimeMs">;
  try {
    parsed = JSON.parse(jsonMatch[0]);
  } catch (e) {
    console.error("[Gemini] JSON.parse failed:", (e as Error).message, jsonMatch[0].slice(0, 200));
    return buildFallback(networkResults, processingTimeMs);
  }

  return {
    ...parsed,
    score:           Math.max(0, Math.min(100, Math.round(Number(parsed.score) || 0))),
    color:           scoreToColor(parsed.score),
    processingTimeMs,
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function scoreToColor(score: number): string {
  if (score >= 80) return "#22c55e";
  if (score >= 50) return "#f59e0b";
  if (score >= 20) return "#ef4444";
  return "#7f1d1d";
}

function buildFallback(r: NetworkApiResults, processingTimeMs: number): TrustAnalysis {
  const signals: TrustSignal[] = [];
  let score = 100;

  // KYC Match (40%)
  if (r.kycMatch) {
    const vals    = Object.values(r.kycMatch).filter(v => v !== undefined);
    const matches = vals.filter(v => v === "true").length;
    if (vals.length === 0) {
      score -= 5;
      signals.push({ name: "KYC Match", status: "WARN", weight: 0.40, detail: "No KYC fields provided" });
    } else if (matches === vals.length) {
      signals.push({ name: "KYC Match", status: "PASS", weight: 0.40, detail: `All ${matches} fields match` });
    } else if (matches === 0) {
      score -= 30;
      signals.push({ name: "KYC Match", status: "FAIL", weight: 0.40, detail: "No fields match operator records" });
    } else {
      score -= 15;
      signals.push({ name: "KYC Match", status: "WARN", weight: 0.40, detail: `${matches}/${vals.length} fields match` });
    }
  } else {
    score -= 10;
    signals.push({ name: "KYC Match", status: "UNKNOWN", weight: 0.40, detail: r.errors.kycMatch ?? "Unavailable" });
  }

  // SIM Swap (35%)
  if (r.simSwap) {
    if (r.simSwap.swapped) {
      score -= 35;
      signals.push({ name: "SIM Swap", status: "FAIL", weight: 0.35,
        detail: `SIM swapped${r.simSwap.latestSimChange ? ` at ${r.simSwap.latestSimChange}` : " recently"}` });
    } else {
      signals.push({ name: "SIM Swap", status: "PASS", weight: 0.35, detail: "No recent SIM swap" });
    }
  } else {
    score -= 10;
    signals.push({ name: "SIM Swap", status: "UNKNOWN", weight: 0.35, detail: r.errors.simSwap ?? "Unavailable" });
  }

  // Number Verify (25%)
  if (r.numberVerify) {
    const { devicePhoneNumberVerified, connectivityStatus, connectivity } = r.numberVerify;
    const hasData = (connectivity ?? []).includes("DATA") || connectivityStatus.includes("DATA");
    if (!devicePhoneNumberVerified) {
      score -= 25;
      signals.push({ name: "Number Verification", status: "FAIL", weight: 0.25,
        detail: `Device not active — ${connectivityStatus}` });
    } else if (!hasData) {
      score -= 10;
      signals.push({ name: "Number Verification", status: "WARN", weight: 0.25,
        detail: `Active but SMS only — ${connectivityStatus}` });
    } else {
      signals.push({ name: "Number Verification", status: "PASS", weight: 0.25,
        detail: `Active on network — ${connectivityStatus}` });
    }
  } else {
    score -= 10;
    signals.push({ name: "Number Verification", status: "UNKNOWN", weight: 0.25,
      detail: r.errors.numberVerify ?? "Unavailable" });
  }

  const s     = Math.max(0, Math.min(100, score));
  const level = s >= 80 ? "HIGH" : s >= 50 ? "MEDIUM" : s >= 20 ? "LOW" : "CRITICAL";
  const pass  = signals.filter(x => x.status === "PASS").length;

  return {
    score: s, level, color: scoreToColor(s),
    explanation: `Rule-based fallback (Gemini unavailable). Score ${s}/100 — ${pass}/${signals.length} signals passing.`,
    signals,
    recommendation: level === "HIGH" ? "APPROVE — identity verified"
      : level === "MEDIUM" ? "REVIEW — manual verification recommended"
      : "REJECT — significant fraud indicators detected",
    processingTimeMs,
  };
}
