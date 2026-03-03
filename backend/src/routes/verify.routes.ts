import { Router, Request, Response } from "express";
import { z } from "zod";
import { fetchAllNetworkSignals, testNokiaConnection, listMcpTools } from "../services/networkapi.service";
import { generateTrustAnalysis } from "../services/gemini.service";
import { getGeminiModel } from "../config/gemini";
import { env } from "../config/env";
import type { VerifyResponse, ApiError } from "../types";

const router = Router();

// ─── Input schema ─────────────────────────────────────────────────────────────

const VerifySchema = z.object({
  phoneNumber: z
    .string()
    .regex(/^\+?[1-9]\d{6,14}$/, "Invalid phone number — use E.164 format, e.g. +34612345678"),
  context:    z.string().max(200).optional(),
  // KYC Match fields (optional)
  givenName:  z.string().max(100).optional(),
  familyName: z.string().max(100).optional(),
  birthdate:  z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Birthdate format: YYYY-MM-DD").optional(),
  email:      z.string().email().optional(),
  idDocument: z.string().max(50).optional(),
});

// ─── POST /api/verify ────────────────────────────────────────────────────────

router.post("/verify", async (req: Request, res: Response): Promise<void> => {
  const parsed = VerifySchema.safeParse(req.body);
  if (!parsed.success) {
    const err: ApiError = {
      error: "VALIDATION_ERROR",
      message: parsed.error.errors.map((e) => e.message).join("; "),
      statusCode: 400,
    };
    res.status(400).json(err);
    return;
  }

  const { phoneNumber, context = "Identity verification", ...kycFields } = parsed.data;
  const startTime = Date.now();

  try {
    // 1. Llama las 3 APIs Nokia NaC en paralelo: KYC Match + SIM Swap + Number Verification
    const networkResults = await fetchAllNetworkSignals({ phoneNumber, context, ...kycFields });
    const networkTime = Date.now() - startTime;

    // 2. Gemini genera el Trust Score + explicación
    const trust = await generateTrustAnalysis(
      phoneNumber,
      networkResults,
      context,
      Date.now() - startTime
    );

    const response: VerifyResponse = {
      phoneNumber,
      networkResults,
      trust,
      timestamp: new Date().toISOString(),
    };

    console.log(
      `[verify] ${phoneNumber} → score=${trust.score} level=${trust.level} (network=${networkTime}ms total=${trust.processingTimeMs}ms)`
    );

    res.json(response);
  } catch (err) {
    console.error("[verify] Unexpected error:", err);
    const apiErr: ApiError = {
      error: "INTERNAL_ERROR",
      message: err instanceof Error ? err.message : "An unexpected error occurred",
      statusCode: 500,
    };
    res.status(500).json(apiErr);
  }
});

// ─── GET /api/health ──────────────────────────────────────────────────────────

router.get("/health", (_req: Request, res: Response): void => {
  res.json({
    status: "ok",
    service: "TrustGate API",
    timestamp: new Date().toISOString(),
    geminiModel: env.geminiModel,
    mcpGateway: env.mcpGatewayUrl,
    nokiaHost: env.rapidApiHost,
    mockMode: env.mockNetworkApi,
  });
});

// ─── GET /api/diagnostics ─────────────────────────────────────────────────────

router.get("/diagnostics", async (_req: Request, res: Response): Promise<void> => {
  const results: Record<string, unknown> = {
    timestamp: new Date().toISOString(),
    mockNetworkApi: env.mockNetworkApi,
  };

  // Test Gemini
  try {
    const model = getGeminiModel();
    const r = await model.generateContent("Reply with only the word OK");
    results.gemini = {
      ok: true,
      model: env.geminiModel,
      response: r.response.text().trim(),
    };
  } catch (err) {
    results.gemini = {
      ok: false,
      model: env.geminiModel,
      error: err instanceof Error ? err.message : String(err),
    };
  }

  // Test Nokia NaC MCP gateway
  const nokiaResult = await testNokiaConnection();
  results.nokiaMcpGateway = {
    ...nokiaResult,
    gateway: env.mcpGatewayUrl,
    apiHost: env.rapidApiHost,
  };

  // Lista tools disponibles si el gateway responde
  if (nokiaResult.reachable) {
    try {
      const tools = await listMcpTools();
      results.availableMcpTools = tools;
    } catch {
      results.availableMcpTools = "error fetching tools list";
    }
  }

  const allOk = (results.gemini as { ok: boolean }).ok && nokiaResult.reachable;
  res.status(allOk ? 200 : 207).json(results);
});

export default router;
