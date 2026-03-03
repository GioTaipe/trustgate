import type { CSSProperties } from "react";
import type { TrustAnalysis } from "../types";

interface Props {
  trust:            TrustAnalysis;
  phoneNumber:      string;
  processingTimeMs: number;
}

const RADIUS        = 65;
const CIRCUMFERENCE = Math.round(2 * Math.PI * RADIUS); // 408

function scoreToColor(score: number): string {
  if (score >= 80) return "var(--green)";
  if (score >= 50) return "var(--amber)";
  if (score >= 20) return "var(--red)";
  return "var(--red)";
}

function levelToBadge(level: string): string {
  if (level === "HIGH")   return "badge badge-green";
  if (level === "MEDIUM") return "badge badge-amber";
  return "badge badge-red";
}

export function TrustScoreCard({ trust, phoneNumber, processingTimeMs }: Props) {
  const ringOffset = Math.round(CIRCUMFERENCE - (trust.score / 100) * CIRCUMFERENCE);
  const color      = scoreToColor(trust.score);

  return (
    <div className="panel fade-in" style={styles.card}>

      {/* ── Ring (izquierda, tamaño fijo) ── */}
      <div style={styles.ringWrap}>
        <svg
          width={160} height={160} viewBox="0 0 160 160"
          style={{ transform: "rotate(-90deg)", overflow: "visible" }}
        >
          <defs>
            <filter id="neon-glow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <circle cx={80} cy={80} r={RADIUS} fill="none" stroke="var(--border)" strokeWidth={8} />
          <circle
            cx={80} cy={80} r={RADIUS}
            fill="none" stroke={color} strokeWidth={8} strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            className="ring-arc"
            style={{ "--ring-offset": ringOffset } as CSSProperties}
            filter="url(#neon-glow)"
          />
        </svg>
        {/* Número centrado sobre el ring */}
        <div style={styles.ringCenter}>
          <span style={{ ...styles.scoreNum, color }}>{trust.score}</span>
          <span className="label">TRUST</span>
        </div>
      </div>

      {/* ── Separador vertical ── */}
      <div style={styles.sep} />

      {/* ── Info (derecha, ocupa el resto del ancho) ── */}
      <div style={styles.info}>
        {/* Fila superior: badge + teléfono + tiempo */}
        <div style={styles.infoTop}>
          <span className={levelToBadge(trust.level)}>{trust.level}</span>
          <div style={styles.metaRight}>
            <span style={styles.phone}>{phoneNumber}</span>
            <span className="label">{processingTimeMs}ms</span>
          </div>
        </div>

        {/* Decisión */}
        <div style={styles.recBlock}>
          <span className="label" style={{ display: "block", marginBottom: 6 }}>DECISION</span>
          <span style={{ ...styles.recText, color }}>{trust.recommendation}</span>
        </div>
      </div>
    </div>
  );
}

const styles: Record<string, CSSProperties> = {
  /* Card horizontal */
  card: {
    padding:    "20px 24px",
    display:    "flex",
    flexDirection: "row",
    alignItems: "center",
    gap:        24,
    width:      "100%",
  },

  /* Ring */
  ringWrap: {
    position:  "relative",
    width:     160,
    height:    160,
    flexShrink: 0,
  },
  ringCenter: {
    position:       "absolute",
    inset:          0,
    display:        "flex",
    flexDirection:  "column",
    alignItems:     "center",
    justifyContent: "center",
    gap:            2,
  },
  scoreNum: {
    fontFamily: "var(--font-title)",
    fontSize:   52,
    fontWeight: 800,
    lineHeight: 1,
  },

  /* Separador */
  sep: {
    width:      1,
    alignSelf:  "stretch",
    background: "var(--border)",
    flexShrink: 0,
  },

  /* Info */
  info: {
    flex:          1,
    display:       "flex",
    flexDirection: "column",
    gap:           16,
    minWidth:      0,
  },
  infoTop: {
    display:        "flex",
    alignItems:     "center",
    justifyContent: "space-between",
    gap:            12,
    flexWrap:       "wrap",
  },
  metaRight: {
    display:       "flex",
    flexDirection: "column",
    alignItems:    "flex-end",
    gap:           3,
  },
  phone: {
    fontFamily:    "var(--font-mono)",
    fontSize:      13,
    fontWeight:    700,
    color:         "var(--text)",
    letterSpacing: "0.02em",
  },
  recBlock: {
    borderTop:  "1px solid var(--border)",
    paddingTop: 14,
  },
  recText: {
    fontFamily: "var(--font-mono)",
    fontSize:   12,
    fontWeight: 700,
    lineHeight: 1.6,
  },
};
