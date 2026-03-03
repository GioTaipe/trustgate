import { useState, FormEvent, ChangeEvent } from "react";
import type { CSSProperties } from "react";
import type { VerifyFormData } from "../types";

interface Props {
  onVerify: (form: VerifyFormData) => void;
  loading:  boolean;
}

const USE_CASES = [
  "Bank account opening",
  "Age verification (18+)",
  "Gig platform onboarding",
  "Online casino KYC",
  "Loan application",
  "SIM card registration",
];

export function VerificationForm({ onVerify, loading }: Props) {
  const [form, setForm] = useState<VerifyFormData>({
    phoneNumber: "",
    context:     USE_CASES[0],
    givenName:   "",
    familyName:  "",
    birthdate:   "",
    email:       "",
    idDocument:  "",
  });
  const [showKyc, setShowKyc] = useState(false);

  const set = (k: keyof VerifyFormData) =>
    (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm(prev => ({ ...prev, [k]: e.target.value }));

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.phoneNumber.trim()) return;
    onVerify(form);
  }

  const canSubmit = !loading && !!form.phoneNumber.trim();

  return (
    <form onSubmit={handleSubmit}>
      {/* ── Fila principal — "form-row" es responsive via CSS ── */}
      <div className="form-row">

        {/* Phone — crece todo lo posible */}
        <div style={styles.fieldGrow}>
          <label className="label" style={styles.fieldLabel}>Phone Number</label>
          <input
            className="input-neon"
            type="tel"
            value={form.phoneNumber}
            onChange={set("phoneNumber")}
            placeholder="+34612345678"
            disabled={loading}
            required
          />
        </div>

        {/* Use case — ancho fijo, se colapsa en móvil */}
        <div className="form-field-fixed" style={styles.fieldFixed}>
          <label className="label" style={styles.fieldLabel}>Use Case</label>
          <select
            className="input-neon"
            value={form.context}
            onChange={set("context")}
            disabled={loading}
            style={{ cursor: "pointer" }}
          >
            {USE_CASES.map(uc => (
              <option key={uc} value={uc} style={{ background: "#050A0E" }}>
                {uc}
              </option>
            ))}
          </select>
        </div>

        {/* KYC toggle */}
        <div className="form-field-auto" style={styles.fieldAuto}>
          <label className="label" style={{ ...styles.fieldLabel, opacity: 0 }}>&nbsp;</label>
          <button
            type="button"
            className={`btn-ghost${showKyc ? " active" : ""}`}
            onClick={() => setShowKyc(v => !v)}
            style={styles.actionBtn}
          >
            KYC {showKyc ? "▾" : "▸"}
          </button>
        </div>

        {/* Verify */}
        <div className="form-field-auto" style={styles.fieldAuto}>
          <label className="label" style={{ ...styles.fieldLabel, opacity: 0 }}>&nbsp;</label>
          <button
            type="submit"
            className={`btn-neon${loading ? " loading" : ""}`}
            disabled={!canSubmit}
            style={styles.actionBtn}
          >
            {loading
              ? <span style={styles.loadRow}><span className="spinner" />ANALYZING</span>
              : "VERIFY →"
            }
          </button>
        </div>
      </div>

      {/* ── KYC fields (collapsible) ── */}
      {showKyc && (
        <div className="panel fade-in-up" style={styles.kycPanel}>
          <p className="label" style={{ marginBottom: 16 }}>KYC Match Fields — Optional</p>
          <div style={styles.kycGrid}>
            <KycField label="Given Name"  value={form.givenName  ?? ""} onChange={set("givenName")}  placeholder="John"             disabled={loading} />
            <KycField label="Family Name" value={form.familyName ?? ""} onChange={set("familyName")} placeholder="Doe"              disabled={loading} />
            <KycField label="Birthdate"   value={form.birthdate  ?? ""} onChange={set("birthdate")}  type="date"                    disabled={loading} />
            <KycField label="Email"       value={form.email      ?? ""} onChange={set("email")}      placeholder="john@example.com" type="email" disabled={loading} />
            <KycField label="ID Document" value={form.idDocument ?? ""} onChange={set("idDocument")} placeholder="Passport / DNI"   disabled={loading} />
          </div>
        </div>
      )}
    </form>
  );
}

function KycField({
  label, value, onChange, placeholder, type = "text", disabled,
}: {
  label:        string;
  value:        string;
  onChange:     (e: ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  type?:        string;
  disabled:     boolean;
}) {
  return (
    <div>
      <label className="label" style={{ display: "block", marginBottom: 5 }}>{label}</label>
      <input
        className="input-neon"
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        disabled={disabled}
        style={{ fontSize: 12 }}
      />
    </div>
  );
}

const styles: Record<string, CSSProperties> = {
  /* Campos de la fila principal */
  fieldGrow:  { flex: "1 1 180px", minWidth: 140 },
  fieldFixed: { flex: "0 0 190px" },
  fieldAuto:  { flex: "0 0 auto" },

  fieldLabel: { display: "block", marginBottom: 6 },

  actionBtn: { height: 42, whiteSpace: "nowrap" },

  loadRow: {
    display:        "flex",
    alignItems:     "center",
    justifyContent: "center",
    gap:            8,
  },

  /* Panel KYC expandible */
  kycPanel: {
    marginTop: 16,
    padding:   20,
  },
  kycGrid: {
    display:             "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))",
    gap:                 12,
  },
};
