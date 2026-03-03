import { useState, useEffect } from "react";
import type { CSSProperties } from "react";
import axios from "axios";

interface HealthData {
  geminiModel: string;
  mockMode:    boolean;
}

interface NokiaDiag {
  reachable:  boolean;
  latencyMs?: number;
  error?:     string;
  gateway?:   string;
  apiHost?:   string;
}

interface GeminiDiag {
  ok:        boolean;
  model:     string;
  error?:    string;
  response?: string;
}

interface DiagnosticsData {
  gemini?:            GeminiDiag;
  nokiaMcpGateway?:   NokiaDiag;
  mockNetworkApi?:    boolean;
  availableMcpTools?: string[] | string;
  timestamp?:         string;
}

const BASE = import.meta.env.VITE_API_URL ?? "https://api-service-243016898355.europe-west1.run.app";

export function StatusBar() {
  const [health, setHealth]     = useState<HealthData | null>(null);
  const [diag, setDiag]         = useState<DiagnosticsData | null>(null);
  const [showDiag, setShowDiag] = useState(false);
  const [loading, setLoading]   = useState(false);
  const [diagError, setDiagError] = useState<string | null>(null);

  useEffect(() => {
    axios
      .get<HealthData>(`${BASE}/api/health`)
      .then(r => setHealth(r.data))
      .catch(() => {});
  }, []);

  async function runDiagnostics() {
    setLoading(true);
    setDiagError(null);
    try {
      const { data } = await axios.get<DiagnosticsData>(`${BASE}/api/diagnostics`);
      setDiag(data);
      setShowDiag(true);
    } catch (err) {
      setDiagError(err instanceof Error ? err.message : "Diagnostics failed");
      setShowDiag(true);
    } finally {
      setLoading(false);
    }
  }

  const nokia     = diag?.nokiaMcpGateway;
  const gemini    = diag?.gemini;
  const toolCount = Array.isArray(diag?.availableMcpTools)
    ? diag!.availableMcpTools.length
    : null;

  return (
    <>
      <div style={styles.bar}>
        {/* Left: status dots */}
        <div style={styles.left}>
          <StatusDot
            active={!!health}
            label="API"
            color={health ? "var(--green)" : "var(--muted)"}
          />
          {health && (
            <>
              <StatusDot
                active
                label={health.mockMode ? "NOKIA MOCK" : "NOKIA LIVE"}
                color={health.mockMode ? "var(--amber)" : "var(--green)"}
              />
              <span style={styles.model}>
                ✦ {health.geminiModel}
              </span>
            </>
          )}
        </div>

        {/* Right: diagnostics button */}
        <button
          className="btn-ghost"
          onClick={runDiagnostics}
          disabled={loading}
          style={{ fontSize: 9 }}
        >
          {loading ? "TESTING…" : "DIAGNOSTICS"}
        </button>
      </div>

      {/* ── Diagnostics modal ── */}
      {showDiag && (
        <div style={styles.overlay} onClick={() => setShowDiag(false)}>
          <div
            className="panel"
            style={styles.modal}
            onClick={e => e.stopPropagation()}
          >
            {/* Modal header */}
            <div style={styles.modalHeader}>
              <span style={styles.modalTitle}>CONNECTION DIAGNOSTICS</span>
              <button
                onClick={() => setShowDiag(false)}
                style={styles.closeBtn}
              >
                ✕
              </button>
            </div>

            <hr className="divider" style={{ margin: "12px 0" }} />

            {diagError ? (
              <div style={styles.errBox}>{diagError}</div>
            ) : diag ? (
              <div style={styles.diagList}>
                <DiagRow
                  name="GEMINI AI"
                  ok={gemini?.ok ?? false}
                  detail={
                    gemini?.ok
                      ? `${gemini.model} — ${gemini.response ?? "OK"}`
                      : gemini?.error ?? "No response"
                  }
                />
                <DiagRow
                  name="NOKIA NaC MCP"
                  ok={nokia?.reachable ?? false}
                  detail={
                    nokia?.reachable
                      ? `${nokia.latencyMs}ms · ${nokia.gateway ?? ""}`
                      : nokia?.error ?? "Not reachable"
                  }
                  sub={nokia?.apiHost ? `host: ${nokia.apiHost}` : undefined}
                />
                {toolCount !== null && (
                  <div style={styles.toolRow}>
                    <span style={{ color: "var(--cyan)", fontFamily: "var(--font-mono)", fontSize: 11 }}>
                      {toolCount} MCP TOOLS AVAILABLE
                    </span>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      )}
    </>
  );
}

function StatusDot({ active, label, color }: { active: boolean; label: string; color: string }) {
  return (
    <span style={styles.dotWrap}>
      <span
        style={{ ...styles.dotCircle, background: color }}
        className={active ? "pulse-green" : ""}
      />
      <span style={styles.dotLabel}>{label}</span>
    </span>
  );
}

function DiagRow({
  name, ok, detail, sub,
}: {
  name: string; ok: boolean; detail: string; sub?: string;
}) {
  return (
    <div style={styles.diagRow}>
      <span style={{ color: ok ? "var(--green)" : "var(--red)", fontWeight: 700, flexShrink: 0 }}>
        {ok ? "✓" : "✗"}
      </span>
      <div>
        <p className="label" style={{ marginBottom: 3 }}>{name}</p>
        <p style={{ ...styles.diagDetail, color: ok ? "var(--muted)" : "var(--red)" }}>{detail}</p>
        {sub && <p style={styles.diagSub}>{sub}</p>}
      </div>
    </div>
  );
}

const styles: Record<string, CSSProperties> = {
  bar: {
    display:      "flex",
    alignItems:   "center",
    gap:          12,
    padding:      "6px 40px",
    background:   "rgba(5,10,14,0.9)",
    borderBottom: "1px solid var(--border)",
    fontSize:     11,
    fontFamily:   "var(--font-mono)",
    position:     "relative",
    zIndex:       2,
    flexWrap:     "wrap",   /* en móvil se apilan si no caben */
  },
  left:      { display: "flex", alignItems: "center", gap: 16, flex: 1 },
  dotWrap:   { display: "flex", alignItems: "center", gap: 6 },
  dotCircle: { width: 6, height: 6, borderRadius: "50%", display: "inline-block", flexShrink: 0 },
  dotLabel:  { color: "var(--muted)", fontSize: 9, letterSpacing: "1.5px", textTransform: "uppercase" },
  model:     { color: "var(--muted)", fontSize: 9, letterSpacing: "1px" },

  overlay: {
    position:       "fixed",
    inset:          0,
    background:     "rgba(5,10,14,0.85)",
    display:        "flex",
    alignItems:     "center",
    justifyContent: "center",
    zIndex:         200,
  },
  modal: {
    width:   480,
    padding: 24,
  },
  modalHeader: {
    display:        "flex",
    justifyContent: "space-between",
    alignItems:     "center",
  },
  modalTitle: {
    fontFamily:    "var(--font-title)",
    fontSize:      14,
    fontWeight:    800,
    color:         "var(--text)",
    letterSpacing: "2px",
  },
  closeBtn: {
    background: "none",
    border:     "none",
    color:      "var(--muted)",
    cursor:     "pointer",
    fontSize:   16,
    fontFamily: "var(--font-mono)",
  },
  diagList: { display: "flex", flexDirection: "column", gap: 10 },
  diagRow: {
    display:     "flex",
    gap:         12,
    alignItems:  "flex-start",
    padding:     "12px 14px",
    background:  "rgba(0,0,0,0.3)",
    border:      "1px solid var(--border)",
    borderRadius: 3,
    fontFamily:  "var(--font-mono)",
    fontSize:    12,
  },
  diagDetail: { fontSize: 11, lineHeight: 1.5, marginTop: 2 },
  diagSub:    { fontSize: 10, color: "var(--muted)", marginTop: 3 },
  toolRow: {
    padding:     "10px 14px",
    background:  "rgba(0,207,255,0.05)",
    border:      "1px solid rgba(0,207,255,0.15)",
    borderRadius: 3,
  },
  errBox: {
    background:  "rgba(255,59,92,0.08)",
    border:      "1px solid rgba(255,59,92,0.25)",
    borderRadius: 3,
    color:       "var(--red)",
    fontFamily:  "var(--font-mono)",
    fontSize:    12,
    padding:     "10px 14px",
  },
};
