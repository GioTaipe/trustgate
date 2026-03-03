/**
 * Nokia Network as Code — MCP Client
 *
 * Las 3 APIs del proyecto TrustGate (llamadas en paralelo):
 *
 *   1. KYC Match        → verifyKYCMatch
 *      Verifica que nombre/DNI/dirección coincide con datos del operador
 *
 *   2. SIM Swap         → checkSimSwap + retrieveSimSwapDate
 *      Detecta si la SIM fue cambiada recientemente (señal de fraude)
 *
 *   3. Number Verification → getConnectivityStatus + getReachabilityStatus
 *      phoneNumberVerify requiere OAuth del operador, usamos conectividad como proxy.
 *      Confirma que el número está activo en la red en este momento.
 */

import axios from "axios";
import { env } from "../config/env";
import type {
  SimSwapResponse,
  KycMatchResponse,
  NumberVerifyResponse,
  NetworkApiResults,
  VerifyRequest,
} from "../types";

// ─── MCP JSON-RPC ─────────────────────────────────────────────────────────────

let _id = 0;
const MCP_HEADERS = {
  "Content-Type": "application/json",
  "Accept":       "application/json",
  "x-api-host":   env.rapidApiHost,
  "x-api-key":    env.rapidApiKey,
};

interface McpEnvelope {
  result?: { content?: Array<{ type: string; text: string }> };
  error?:  { code: number; message: string; data?: string };
}

async function mcpCall(tool: string, args: Record<string, unknown>): Promise<unknown> {
  const { data } = await axios.post<McpEnvelope>(
    env.mcpGatewayUrl,
    { jsonrpc: "2.0", method: "tools/call", params: { name: tool, arguments: args }, id: ++_id },
    { headers: MCP_HEADERS, timeout: 12_000 }
  );

  if (data.error) {
    throw new Error(`MCP [${data.error.code}]: ${data.error.data ?? data.error.message}`);
  }

  const text = data.result?.content?.[0]?.text;
  if (!text) return null;

  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { parsed = text; }

  // Nokia NaC error → "detail" field con string o objeto
  if (parsed && typeof parsed === "object" && "detail" in parsed) {
    const d = (parsed as Record<string, unknown>).detail;
    throw new Error(`Nokia NaC: ${typeof d === "string" ? d : JSON.stringify(d)}`);
  }

  return parsed;
}

// ─── API 1 — KYC Match ────────────────────────────────────────────────────────

async function fetchKycMatch(req: VerifyRequest): Promise<KycMatchResponse> {
  const args: Record<string, unknown> = { phoneNumber: req.phoneNumber };
  if (req.givenName)   args.givenName   = req.givenName;
  if (req.familyName)  args.familyName  = req.familyName;
  if (req.birthdate)   args.birthdate   = req.birthdate;
  if (req.email)       args.email       = req.email;
  if (req.idDocument)  args.idDocument  = req.idDocument;

  const raw = await mcpCall("verifyKYCMatch", args) as Record<string, unknown>;
  return {
    givenNameMatch:  raw?.givenNameMatch  as KycMatchResponse["givenNameMatch"],
    familyNameMatch: raw?.familyNameMatch as KycMatchResponse["familyNameMatch"],
    birthdateMatch:  raw?.birthdateMatch  as KycMatchResponse["birthdateMatch"],
    emailMatch:      raw?.emailMatch      as KycMatchResponse["emailMatch"],
    idDocumentMatch: raw?.idDocumentMatch as KycMatchResponse["idDocumentMatch"],
    addressMatch:    raw?.addressMatch    as KycMatchResponse["addressMatch"],
  };
}

// ─── API 2 — SIM Swap ─────────────────────────────────────────────────────────

async function fetchSimSwap(phone: string): Promise<SimSwapResponse> {
  const [swapRes, dateRes] = await Promise.allSettled([
    mcpCall("checkSimSwap",        { phoneNumber: phone, maxAge: 240 }),
    mcpCall("retrieveSimSwapDate", { phoneNumber: phone }),
  ]);

  if (swapRes.status === "rejected") throw swapRes.reason as Error;

  const swap = swapRes.value as Record<string, unknown>;
  const date = dateRes.status === "fulfilled"
    ? (dateRes.value as Record<string, unknown>)
    : null;

  return {
    swapped:         Boolean(swap?.swapped),
    latestSimChange: (date?.latestSimChange as string | undefined) ??
                     (swap?.latestSimChange as string | undefined),
  };
}

// ─── API 3 — Number Verification (via connectivity proxy) ────────────────────

async function fetchNumberVerify(phone: string): Promise<NumberVerifyResponse> {
  const [connRes, reachRes] = await Promise.allSettled([
    mcpCall("getConnectivityStatus",  { device: { phoneNumber: phone } }),
    mcpCall("getReachabilityStatus",  { device: { phoneNumber: phone } }),
  ]);

  const conn  = connRes.status  === "fulfilled" ? (connRes.value  as Record<string, unknown>) : null;
  const reach = reachRes.status === "fulfilled" ? (reachRes.value as Record<string, unknown>) : null;

  if (!conn && connRes.status === "rejected") throw connRes.reason as Error;

  const connectivityStatus = (conn?.connectivityStatus as string) ?? "UNKNOWN";
  const isActive = connectivityStatus !== "NOT_CONNECTED" && connectivityStatus !== "UNKNOWN";

  return {
    devicePhoneNumberVerified: isActive,
    connectivityStatus,
    reachable:    reach ? Boolean(reach.reachable) : undefined,
    connectivity: reach?.connectivity as string[] | undefined,
    source: "connectivity_proxy",
  };
}

// ─── Mock data ────────────────────────────────────────────────────────────────

function buildMock(req: VerifyRequest): NetworkApiResults {
  return {
    simSwap:      { swapped: false },
    kycMatch:     {
      givenNameMatch:  req.givenName  ? "true" : undefined,
      familyNameMatch: req.familyName ? "true" : undefined,
      birthdateMatch:  req.birthdate  ? "true" : undefined,
    },
    numberVerify: {
      devicePhoneNumberVerified: true,
      connectivityStatus: "CONNECTED_DATA",
      reachable: true,
      connectivity: ["DATA", "SMS"],
      source: "connectivity_proxy",
    },
    errors: {},
  };
}

// ─── Orchestrador principal ───────────────────────────────────────────────────

export async function fetchAllNetworkSignals(req: VerifyRequest): Promise<NetworkApiResults> {
  if (env.mockNetworkApi) {
    console.log("[NaC] MOCK MODE");
    return buildMock(req);
  }

  console.log(`[NaC] 3 APIs en paralelo → ${req.phoneNumber}`);

  const [kycResult, simResult, numResult] = await Promise.allSettled([
    fetchKycMatch(req),
    fetchSimSwap(req.phoneNumber),
    fetchNumberVerify(req.phoneNumber),
  ]);

  const out: NetworkApiResults = { simSwap: null, kycMatch: null, numberVerify: null, errors: {} };

  if (kycResult.status === "fulfilled") {
    out.kycMatch = kycResult.value;
    console.log("[NaC] ✅ KYC Match:", out.kycMatch);
  } else {
    out.errors.kycMatch = extractMsg(kycResult.reason);
    console.warn("[NaC] ❌ KYC Match:", out.errors.kycMatch);
  }

  if (simResult.status === "fulfilled") {
    out.simSwap = simResult.value;
    console.log("[NaC] ✅ SIM Swap:", out.simSwap);
  } else {
    out.errors.simSwap = extractMsg(simResult.reason);
    console.warn("[NaC] ❌ SIM Swap:", out.errors.simSwap);
  }

  if (numResult.status === "fulfilled") {
    out.numberVerify = numResult.value;
    console.log("[NaC] ✅ Number Verify:", out.numberVerify);
  } else {
    out.errors.numberVerify = extractMsg(numResult.reason);
    console.warn("[NaC] ❌ Number Verify:", out.errors.numberVerify);
  }

  return out;
}

// ─── Diagnóstico ──────────────────────────────────────────────────────────────

export async function testNokiaConnection() {
  const t0 = Date.now();
  try {
    await axios.post(env.mcpGatewayUrl,
      { jsonrpc: "2.0", method: "initialize",
        params: { protocolVersion: "2024-11-05", capabilities: { tools: {} }, clientInfo: { name: "trustgate", version: "1.0.0" } },
        id: ++_id },
      { headers: MCP_HEADERS, timeout: 8_000 });
    return { reachable: true, latencyMs: Date.now() - t0 };
  } catch (err) {
    return { reachable: false, error: extractMsg(err) };
  }
}

export async function listMcpTools(): Promise<string[]> {
  const { data } = await axios.post<{ result?: { tools?: Array<{ name: string }> } }>(
    env.mcpGatewayUrl,
    { jsonrpc: "2.0", method: "tools/list", params: {}, id: ++_id },
    { headers: MCP_HEADERS, timeout: 10_000 }
  );
  return (data.result?.tools ?? []).map((t) => t.name);
}

function extractMsg(e: unknown): string {
  if (axios.isAxiosError(e)) return e.response?.data?.message ?? e.response?.data?.error ?? e.message;
  if (e instanceof Error) return e.message;
  return String(e);
}
