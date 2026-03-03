import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.resolve(__dirname, "../../.env") });

export const env = {
  port: parseInt(process.env.PORT ?? "3001", 10),
  nodeEnv: process.env.NODE_ENV ?? "development",

  geminiApiKey: process.env.GEMINI_API_KEY ?? "",
  geminiModel: process.env.GEMINI_MODEL ?? "gemini-2.5-pro",

  rapidApiKey: process.env.RAPIDAPI_KEY ?? "",
  rapidApiHost: process.env.RAPIDAPI_HOST ?? "network-as-code.nokia.rapidapi.com",

  // MCP gateway — the correct way to call Nokia NaC via RapidAPI Hub
  mcpGatewayUrl: process.env.MCP_GATEWAY_URL ?? "https://mcp-eu.rapidapi.com",

  mockNetworkApi: process.env.MOCK_NETWORK_API === "true",
} as const;
