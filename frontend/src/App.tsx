import { useState } from "react";
import type { CSSProperties } from "react";
import { VerificationForm }  from "./components/VerificationForm";
import { TrustScoreCard }    from "./components/TrustScoreCard";
import { SignalChecks }      from "./components/SignalChecks";
import { ExplanationPanel }  from "./components/ExplanationPanel";
import { StatusBar }         from "./components/StatusBar";
import { verifyIdentity }    from "./services/api";
import type { VerifyResponse, ApiError, VerifyFormData } from "./types";

export default function App() {
  const [loading, setLoading] = useState(false);
  const [result,  setResult]  = useState<VerifyResponse | null>(null);
  const [error,   setError]   = useState<string | null>(null);

  async function handleVerify(form: VerifyFormData) {
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const data = await verifyIdentity(form);
      setResult(data);
    } catch (err: unknown) {
      if (err && typeof err === "object" && "response" in err) {
        const axiosErr = err as { response?: { data?: ApiError } };
        setError(axiosErr.response?.data?.message ?? "Verification failed");
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("An unexpected error occurred");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {/* Scan-line overlay */}
      <div className="scan-line" />

      <div style={styles.root}>
        {/* ── Header — usa clase CSS para ser responsive ── */}
        <header className="app-header">
          <div style={styles.logo}>
            <span style={styles.logoHex}>⬡</span>
            <span style={styles.logoText}>TRUSTGATE</span>
          </div>
          {/* app-tagline se oculta en móvil via CSS */}
          <span className="app-tagline" style={styles.tagline}>
            Nokia Network as Code · Gemini AI · KYC in &lt; 10s
          </span>
        </header>

        {/* ── Status bar ── */}
        <StatusBar />

        {/* ── Main — usa clase CSS para padding responsive ── */}
        <main className="app-main">

          {/* INPUT PANEL */}
          <section className="panel" style={styles.inputPanel}>
            <span className="label">IDENTITY VERIFICATION</span>
            <div style={{ marginTop: 16 }}>
              <VerificationForm onVerify={handleVerify} loading={loading} />
            </div>
          </section>

          {/* ERROR */}
          {error && (
            <div style={styles.errorBox} className="fade-in">
              <span style={{ color: "var(--red)", fontWeight: 700, marginRight: 8 }}>
                ERROR
              </span>
              {error}
            </div>
          )}

          {/* RESULTS — todos los paneles al mismo ancho que Identity Verification */}
          {result && (
            <div style={styles.results} className="fade-in">
              <TrustScoreCard
                trust={result.trust}
                phoneNumber={result.phoneNumber}
                processingTimeMs={result.trust.processingTimeMs}
              />
              <SignalChecks signals={result.trust.signals} />
              <ExplanationPanel
                explanation={result.trust.explanation}
                timestamp={result.timestamp}
              />
            </div>
          )}
        </main>

        {/* ── Footer ── */}
        <footer style={styles.footer}>
          <span className="label">
            TRUSTGATE · NOKIA NETWORK AS CODE + GEMINI 2.0 FLASH · HACKATHON 2026
          </span>
        </footer>
      </div>
    </>
  );
}

const styles: Record<string, CSSProperties> = {
  root: {
    minHeight:     "100vh",
    display:       "flex",
    flexDirection: "column",
    position:      "relative",
    zIndex:        1,
  },
  logo: {
    display:    "flex",
    alignItems: "center",
    gap:        10,
  },
  logoHex: {
    fontSize:   22,
    color:      "var(--green)",
    lineHeight: 1,
  },
  logoText: {
    fontFamily:    "var(--font-title)",
    fontSize:      18,
    fontWeight:    800,
    color:         "var(--text)",
    letterSpacing: "3px",
  },
  tagline: {
    fontFamily:    "var(--font-mono)",
    fontSize:      10,
    color:         "var(--muted)",
    letterSpacing: "1px",
  },
  inputPanel: {
    padding: 24,
  },
  errorBox: {
    fontFamily:   "var(--font-mono)",
    fontSize:     12,
    color:        "var(--text)",
    background:   "rgba(255,59,92,0.07)",
    border:       "1px solid rgba(255,59,92,0.25)",
    borderRadius: 3,
    padding:      "12px 16px",
  },
  results: {
    display:       "flex",
    flexDirection: "column",
    gap:           16,
  },
  footer: {
    borderTop:   "1px solid var(--border)",
    padding:     "12px 40px",
    textAlign:   "center",
    background:  "rgba(5,10,14,0.8)",
  },
};
