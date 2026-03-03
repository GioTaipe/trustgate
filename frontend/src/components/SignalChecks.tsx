import type { CSSProperties } from "react";
import type { TrustSignal } from "../types";

interface Props {
  signals: TrustSignal[];
}

type StatusCfg = {
  badge:  string;
  pulse:  string;
  color:  string;
  symbol: string;
};

const STATUS_MAP: Record<string, StatusCfg> = {
  PASS:    { badge: "badge badge-green", pulse: "pulse-green", color: "var(--green)", symbol: "PASS"    },
  FAIL:    { badge: "badge badge-red",   pulse: "pulse-red",   color: "var(--red)",   symbol: "FAIL"    },
  WARN:    { badge: "badge badge-amber", pulse: "pulse-amber", color: "var(--amber)", symbol: "WARN"    },
  UNKNOWN: { badge: "badge badge-muted", pulse: "",            color: "var(--muted)", symbol: "N/A"     },
};

function weightLabel(w: number): string {
  return `${Math.round(w * 100)}%`;
}

export function SignalChecks({ signals }: Props) {
  return (
    <div className="panel fade-in" style={styles.card}>
      <p className="label" style={{ marginBottom: 8 }}>Network Signals</p>

      <div style={styles.list}>
        {signals.map((signal, i) => {
          const cfg = STATUS_MAP[signal.status] ?? STATUS_MAP.UNKNOWN;
          return (
            <div
              key={signal.name}
              className="fade-in-up"
              style={{ ...styles.row, animationDelay: `${i * 0.12}s` }}
            >
              {/* Pulse dot */}
              <span
                style={{ ...styles.dot, background: cfg.color }}
                className={cfg.pulse}
              />

              {/* Signal info */}
              <div style={styles.info}>
                <div style={styles.nameRow}>
                  <span style={styles.name}>{signal.name}</span>
                  <span className="label">{weightLabel(signal.weight)}</span>
                </div>
                <span style={styles.detail}>{signal.detail}</span>
              </div>

              {/* Status badge */}
              <span className={cfg.badge}>{signal.status}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const styles: Record<string, CSSProperties> = {
  card: {
    padding:       24,
    width:         "100%",  /* ocupa el ancho de su celda en el grid */
    display:       "flex",
    flexDirection: "column",
    gap:           0,
  },
  list: {
    display:       "flex",
    flexDirection: "column",
    gap:           10,
  },
  row: {
    display:    "flex",
    alignItems: "center",
    gap:        12,
    padding:    "12px 14px",
    background: "rgba(0,0,0,0.25)",
    border:     "1px solid var(--border)",
    borderRadius: 3,
  },
  dot: {
    width:        8,
    height:       8,
    borderRadius: "50%",
    flexShrink:   0,
  },
  info: {
    flex:          1,
    display:       "flex",
    flexDirection: "column",
    gap:           3,
    overflow:      "hidden",
  },
  nameRow: {
    display:        "flex",
    justifyContent: "space-between",
    alignItems:     "baseline",
    gap:            8,
  },
  name: {
    fontFamily: "var(--font-mono)",
    fontSize:   12,
    fontWeight: 700,
    color:      "var(--text)",
  },
  detail: {
    fontFamily:  "var(--font-mono)",
    fontSize:    11,
    color:       "var(--muted)",
    lineHeight:  1.4,
    overflow:    "hidden",
    textOverflow: "ellipsis",
    whiteSpace:  "nowrap",
  },
};
