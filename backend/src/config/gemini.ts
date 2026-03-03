import { GoogleGenerativeAI, GenerativeModel } from "@google/generative-ai";
import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) throw new Error("GEMINI_API_KEY is not set in environment variables");

const modelName = process.env.GEMINI_MODEL ?? "gemini-2.0-flash";
console.log(`[Gemini] model: ${modelName}`);

const genAI = new GoogleGenerativeAI(apiKey);

export function getGeminiModel(): GenerativeModel {
  return genAI.getGenerativeModel({
    model: modelName,
    generationConfig: {
      temperature:     0.2,
      topP:            0.8,
      maxOutputTokens: 8192,
    },
  });
}

export { modelName };
