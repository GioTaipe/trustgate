/**
 * Probe: KYC Match + SIM Swap + Number Verification + Gemini test
 * Ejecutar: npx tsx src/test/mcp-probe.ts
 */
import axios from "axios";
import dotenv from "dotenv";
import path from "path";
import { GoogleGenerativeAI } from "@google/generative-ai";

dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

const MCP_URL  = process.env.MCP_GATEWAY_URL ?? "https://mcp-eu.rapidapi.com";
const API_HOST = process.env.RAPIDAPI_HOST   ?? "network-as-code.nokia.rapidapi.com";
const API_KEY  = process.env.RAPIDAPI_KEY    ?? "";
const PHONE    = process.argv[2]             ?? "+99999991000";

const MCP_HEADERS = {
  "Content-Type": "application/json",
  "Accept":       "application/json",
  "x-api-host":   API_HOST,
  "x-api-key":    API_KEY,
};

let _id = 0;
async function callTool(name: string, args: Record<string, unknown>) {
  const body = { jsonrpc: "2.0", method: "tools/call", params: { name, arguments: args }, id: ++_id };
  console.log(`\n🔧 ${name}`);
  console.log("   args:", JSON.stringify(args, null, 2));
  const { data } = await axios.post(MCP_URL, body, { headers: MCP_HEADERS, timeout: 15_000 });
  if (data.error) {
    console.log(`   ❌ MCP error: ${data.error.data ?? data.error.message}`);
    return null;
  }
  const text = data.result?.content?.[0]?.text;
  let parsed: unknown = text;
  try { parsed = JSON.parse(text ?? "null"); } catch { /**/ }
  console.log("   ✅ Response:", JSON.stringify(parsed, null, 4));
  return parsed;
}

async function testGemini() {
  const key   = process.env.GEMINI_API_KEY ?? "";
  const model = process.env.GEMINI_MODEL   ?? "gemini-2.0-flash";
  console.log(`\n🤖 Testing Gemini — model: ${model}`);
  try {
    const genAI = new GoogleGenerativeAI(key);
    const m     = genAI.getGenerativeModel({ model });
    const r     = await m.generateContent("Reply with only the word WORKING");
    console.log("   ✅ Gemini OK:", r.response.text().trim());
  } catch (err) {
    console.log("   ❌ Gemini FAIL:", err instanceof Error ? err.message : String(err));
    // Intentar con fallback
    for (const fallback of ["gemini-2.0-flash", "gemini-1.5-flash"]) {
      try {
        console.log(`   🔄 Trying fallback: ${fallback}`);
        const genAI = new GoogleGenerativeAI(key);
        const m     = genAI.getGenerativeModel({ model: fallback });
        const r     = await m.generateContent("Reply with only the word WORKING");
        console.log(`   ✅ ${fallback} WORKS:`, r.response.text().trim());
        break;
      } catch (e2) {
        console.log(`   ❌ ${fallback} failed:`, e2 instanceof Error ? e2.message : String(e2));
      }
    }
  }
}

async function main() {
  console.log("══════════════════════════════════════════════");
  console.log("  TrustGate — 3 API Probe + Gemini Test");
  console.log(`  Phone  : ${PHONE}`);
  console.log(`  Gateway: ${MCP_URL}`);
  console.log("══════════════════════════════════════════════");

  // 1. SIM Swap
  console.log("\n═══ 1. SIM SWAP ═══");
  await callTool("checkSimSwap", { phoneNumber: PHONE, maxAge: 240 });

  // 2. Number Verification — probar variantes de parámetros
  console.log("\n═══ 2. NUMBER VERIFICATION ═══");
  await callTool("phoneNumberVerify", { phoneNumber: PHONE });
  await callTool("phoneNumberVerify", { phoneNumber: PHONE, authorization: "", code: "" });
  await callTool("phoneNumberShare",  { phoneNumber: PHONE });

  // 3. KYC Match — probar con datos de test
  console.log("\n═══ 3. KYC MATCH ═══");
  await callTool("verifyKYCMatch", { phoneNumber: PHONE });
  await callTool("verifyKYCMatch", { phoneNumber: PHONE, givenName: "John", familyName: "Doe" });
  await callTool("verifyKYCMatch", {
    phoneNumber: PHONE,
    givenName:   "John",
    familyName:  "Doe",
    birthdate:   "1990-01-01",
  });

  // 4. Gemini
  console.log("\n═══ 4. GEMINI ═══");
  await testGemini();

  console.log("\n══════════════════════════════════════════════");
  console.log("  Probe complete");
  console.log("══════════════════════════════════════════════");
}

main().catch(console.error);
