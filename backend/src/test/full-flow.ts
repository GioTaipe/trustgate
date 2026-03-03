/**
 * Test del flujo completo: Nokia NaC 3 APIs → Gemini Trust Score
 * Ejecutar: npx tsx src/test/full-flow.ts
 */
import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

import { fetchAllNetworkSignals } from "../services/networkapi.service";
import { generateTrustAnalysis }  from "../services/gemini.service";

const PHONE = process.argv[2] ?? "+99999991000";

async function main() {
  console.log("═══════════════════════════════════════");
  console.log("  TrustGate Full Flow Test");
  console.log(`  Phone: ${PHONE}`);
  console.log("═══════════════════════════════════════\n");

  // 1. Nokia NaC — 3 APIs
  console.log("STEP 1 — Nokia NaC (3 APIs en paralelo)");
  const networkResults = await fetchAllNetworkSignals({
    phoneNumber: PHONE,
    givenName:   "John",
    familyName:  "Doe",
    birthdate:   "1990-01-01",
  });
  console.log("\nNetwork results:");
  console.log(JSON.stringify(networkResults, null, 2));

  // 2. Gemini Trust Score
  console.log("\nSTEP 2 — Gemini Trust Analysis");
  const trust = await generateTrustAnalysis(
    PHONE,
    networkResults,
    "Bank account opening",
    0
  );
  console.log("\nTrust analysis:");
  console.log(JSON.stringify(trust, null, 2));

  console.log("\n═══════════════════════════════════════");
  console.log(`  Score: ${trust.score}/100  Level: ${trust.level}`);
  console.log(`  Source: ${trust.explanation.startsWith("Rule-based") ? "FALLBACK" : "GEMINI ✅"}`);
  console.log("═══════════════════════════════════════");
}

main().catch(console.error);
