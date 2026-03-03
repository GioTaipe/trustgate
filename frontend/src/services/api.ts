import axios from "axios";
import type { VerifyResponse, VerifyFormData } from "../types";

const BASE = import.meta.env.VITE_API_URL ?? "https://api-service-243016898355.europe-west1.run.app";
const client = axios.create({ baseURL: BASE, timeout: 30_000 });

export async function verifyIdentity(form: VerifyFormData): Promise<VerifyResponse> {
  // Elimina campos vacíos antes de enviar
  const payload = Object.fromEntries(
    Object.entries(form).filter(([, v]) => v !== "" && v !== undefined)
  );
  const { data } = await client.post<VerifyResponse>("/api/verify", payload);
  return data;
}
