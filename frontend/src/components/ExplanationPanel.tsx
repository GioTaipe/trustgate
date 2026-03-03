import type { CSSProperties } from "react";

interface Props {
  explanation: string;
  timestamp:   string;
}

export function ExplanationPanel({ explanation, timestamp }: Props) {
  const time = new Date(timestamp).toLocaleTimeString(undefined, {
    hour:   "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  const isGemini = !explanation.startsWith("Rule-based");

  return (
    <div className="panel fade-in-up" style={styles.card}>
      {/* Header */}
      <div style={styles.header}>
        <div style={styles.headerLeft}>
          <span
            style={{ ...styles.dot, background: isGemini ? "var(--cyan)" : "var(--muted)" }}
            className={isGemini ? "pulse-green" : ""}
          />
          <span className="label">
            {isGemini ? "GEMINI AI ANALYSIS" : "RULE-BASED FALLBACK"}
          </span>
        </div>
        <span className="label">{time}</span>
      </div>

      <hr className="divider" style={{ margin: "12px 0" }} />

      {/* Explanation text */}
      <p style={styles.text}>
        <span className="cursor" style={styles.prompt}>›</span>
        {" "}
        {explanation}
      </p>
    </div>
  );
}

const styles: Record<string, CSSProperties> = {
  card: {
    padding: 24,
  },
  header: {
    display:        "flex",
    justifyContent: "space-between",
    alignItems:     "center",
  },
  headerLeft: {
    display:    "flex",
    alignItems: "center",
    gap:        10,
  },
  dot: {
    width:        8,
    height:       8,
    borderRadius: "50%",
    flexShrink:   0,
  },
  text: {
    fontFamily: "var(--font-mono)",
    fontSize:   13,
    lineHeight: 1.8,
    color:      "var(--text)",
  },
  prompt: {
    color:      "var(--cyan)",
    fontWeight: 700,
    fontSize:   16,
  },
};
