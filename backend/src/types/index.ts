// ─── Nokia NaC MCP Response Types ────────────────────────────────────────────

export interface SimSwapResponse {
  swapped: boolean;
  latestSimChange?: string;
}

export interface KycMatchResponse {
  givenNameMatch?:    "true" | "false" | "not_available";
  familyNameMatch?:   "true" | "false" | "not_available";
  birthdateMatch?:    "true" | "false" | "not_available";
  emailMatch?:        "true" | "false" | "not_available";
  idDocumentMatch?:   "true" | "false" | "not_available";
  addressMatch?:      "true" | "false" | "not_available";
}

export interface NumberVerifyResponse {
  // phoneNumberVerify requires operator OAuth — use connectivity as proxy
  devicePhoneNumberVerified: boolean;
  connectivityStatus: string;
  reachable?: boolean;
  connectivity?: string[];
  source: "operator_oauth" | "connectivity_proxy";
}

// ─── Aggregated Network Signals ───────────────────────────────────────────────

export interface NetworkApiResults {
  simSwap:      SimSwapResponse      | null;
  kycMatch:     KycMatchResponse     | null;
  numberVerify: NumberVerifyResponse | null;
  errors: {
    simSwap?:      string;
    kycMatch?:     string;
    numberVerify?: string;
  };
}

// ─── Trust Score & Gemini ─────────────────────────────────────────────────────

export interface TrustAnalysis {
  score:           number;
  level:           "HIGH" | "MEDIUM" | "LOW" | "CRITICAL";
  color:           string;
  explanation:     string;
  signals:         TrustSignal[];
  recommendation:  string;
  processingTimeMs: number;
}

export interface TrustSignal {
  name:   string;
  status: "PASS" | "FAIL" | "WARN" | "UNKNOWN";
  weight: number;
  detail: string;
}

// ─── Verify Request / Response ────────────────────────────────────────────────

export interface VerifyRequest {
  phoneNumber:  string;
  context?:     string;
  // Campos KYC opcionales para verifyKYCMatch
  givenName?:   string;
  familyName?:  string;
  birthdate?:   string; // YYYY-MM-DD
  email?:       string;
  idDocument?:  string;
}

export interface VerifyResponse {
  phoneNumber:    string;
  networkResults: NetworkApiResults;
  trust:          TrustAnalysis;
  timestamp:      string;
}

export interface ApiError {
  error:      string;
  message:    string;
  statusCode: number;
}
