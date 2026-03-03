export interface TrustSignal {
  name:   string;
  status: "PASS" | "FAIL" | "WARN" | "UNKNOWN";
  weight: number;
  detail: string;
}

export interface TrustAnalysis {
  score:            number;
  level:            "HIGH" | "MEDIUM" | "LOW" | "CRITICAL";
  color:            string;
  explanation:      string;
  signals:          TrustSignal[];
  recommendation:   string;
  processingTimeMs: number;
}

export interface KycMatchResponse {
  givenNameMatch?:  string;
  familyNameMatch?: string;
  birthdateMatch?:  string;
  emailMatch?:      string;
  idDocumentMatch?: string;
  addressMatch?:    string;
}

export interface NumberVerifyResponse {
  devicePhoneNumberVerified: boolean;
  connectivityStatus:        string;
  reachable?:                boolean;
  connectivity?:             string[];
  source:                    string;
}

export interface NetworkApiResults {
  simSwap:      { swapped: boolean; latestSimChange?: string }          | null;
  kycMatch:     KycMatchResponse                                         | null;
  numberVerify: NumberVerifyResponse                                     | null;
  errors: {
    simSwap?:      string;
    kycMatch?:     string;
    numberVerify?: string;
  };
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

export interface VerifyFormData {
  phoneNumber: string;
  context:     string;
  givenName?:  string;
  familyName?: string;
  birthdate?:  string;
  email?:      string;
  idDocument?: string;
}
