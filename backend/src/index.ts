import express from "express";
import cors from "cors";
import { env } from "./config/env";
import verifyRouter from "./routes/verify.routes";

const app = express();

// ─── Middleware ───────────────────────────────────────────────────────────────

app.use(cors({ origin: "*" }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ─── Request logger ───────────────────────────────────────────────────────────

app.use((req, _res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// ─── Routes ───────────────────────────────────────────────────────────────────

app.use("/api", verifyRouter);

// Root
app.get("/", (_req, res) => {
  res.json({
    name: "TrustGate API",
    version: "1.0.0",
    description: "Instant identity verification via Telecom Network APIs + Gemini AI",
    endpoints: {
      verify: "POST /api/verify",
      health: "GET /api/health",
    },
  });
});

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ error: "NOT_FOUND", message: "Endpoint not found", statusCode: 404 });
});

// ─── Start ────────────────────────────────────────────────────────────────────

app.listen(env.port || 8080, () => {
  console.log(`\n🚀 TrustGate API running on http://localhost:${env.port}`);
  console.log(`🤖 Gemini model: ${env.geminiModel}`);
  console.log(`📡 Nokia NaC MCP: ${env.mcpGatewayUrl} (host: ${env.rapidApiHost})`);
  console.log(`🌍 Environment: ${env.nodeEnv}\n`);
});

export default app;
