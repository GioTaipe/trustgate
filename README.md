# TrustGate — Instant Identity Verification

KYC en menos de 2 segundos sin documentos ni selfies. TrustGate consulta directamente la red telefónica del operador a través de las APIs de **Nokia Network as Code** y usa **Gemini AI** para convertir las señales en un Trust Score 0–100 con explicación en lenguaje natural.

---

## Stack tecnológico

| Capa | Tecnología |
|---|---|
| Frontend | React + TypeScript + Vite |
| Backend | Node.js + Express + TypeScript |
| IA | Google Gemini 2.5 Pro (`@google/generative-ai`) |
| APIs de red | Nokia Network as Code via RapidAPI MCP Hub |
| Protocolo Nokia | JSON-RPC 2.0 (MCP) sobre HTTP |
| Validación | Zod |

---

## Estructura del proyecto

```
trustgate1/
├── .env                          # API keys (Gemini + RapidAPI)
├── mcp-config.json               # Config MCP server Nokia NaC
├── package.json                  # Monorepo raíz (workspaces)
│
├── backend/
│   └── src/
│       ├── index.ts              # Entry point Express (puerto 3001)
│       ├── config/
│       │   ├── env.ts            # Variables de entorno tipadas
│       │   └── gemini.ts         # Cliente Gemini singleton
│       ├── services/
│       │   ├── networkapi.service.ts  # Cliente MCP Nokia NaC (3 APIs)
│       │   └── gemini.service.ts      # Trust Score orchestration
│       ├── routes/
│       │   └── verify.routes.ts  # POST /api/verify, GET /api/health
│       ├── types/
│       │   └── index.ts          # Interfaces compartidas
│       └── test/
│           ├── full-flow.ts      # Test end-to-end Nokia + Gemini
│           └── mcp-probe.ts      # Descubrimiento de tools Nokia MCP
│
└── frontend/
    └── src/
        ├── main.tsx              # Entry point React
        ├── App.tsx               # Layout principal + estado global
        ├── styles/
        │   └── global.css        # Design system (variables CSS, animaciones)
        ├── components/
        │   ├── VerificationForm.tsx   # Formulario horizontal de entrada
        │   ├── TrustScoreCard.tsx     # Score ring SVG animado
        │   ├── SignalChecks.tsx       # 3 señales Nokia con stagger animation
        │   ├── ExplanationPanel.tsx   # Análisis Gemini AI
        │   └── StatusBar.tsx          # Estado de conexiones + diagnósticos
        ├── services/
        │   └── api.ts            # Cliente HTTP al backend
        └── types/
            └── index.ts          # Interfaces TypeScript frontend
```

---

## Instalación y arranque

### 1. Variables de entorno

Crea el fichero `.env` en la raíz del proyecto:

```env
# Google Gemini
GEMINI_API_KEY=tu_api_key
GEMINI_MODEL=gemini-2.5-pro

# Nokia Network as Code (RapidAPI)
RAPIDAPI_KEY=tu_rapidapi_key
RAPIDAPI_HOST=network-as-code.nokia.rapidapi.com
MCP_GATEWAY_URL=https://mcp-eu.rapidapi.com

# Servidor
PORT=3001
NODE_ENV=development
MOCK_NETWORK_API=false    # true = datos simulados, false = Nokia real

# Frontend
VITE_API_URL=http://localhost:3001
```

### 2. Instalar dependencias

```bash
npm install           # instala todo el monorepo (backend + frontend)
```

### 3. Arrancar en desarrollo

```bash
# Ambos a la vez (requiere concurrently)
npm run dev

# O por separado
cd backend  && npm run dev   # http://localhost:3001
cd frontend && npm run dev   # http://localhost:5173
```

### 4. Test end-to-end (sin frontend)

```bash
# Número sandbox Nokia NaC
cd backend
npx tsx src/test/full-flow.ts +99999991000
```

---

## Flujo de trabajo completo

### Paso 1 — El usuario rellena el formulario

```
VerificationForm.tsx
│
│  [+34612345678] [Bank account opening] [KYC ▸] [VERIFY →]
│       │                │                  │
│   phoneNumber       context           givenName, familyName,
│                                       birthdate, email, idDocument
│
└── onVerify(form) → App.tsx → handleVerify()
```

### Paso 2 — Frontend llama al backend

```
api.ts
│
└── POST http://localhost:3001/api/verify
    Body: {
      phoneNumber: "+34612345678",
      context:     "Bank account opening",
      givenName:   "John",
      familyName:  "Doe",
      birthdate:   "1990-01-01"
    }
```

### Paso 3 — Backend valida la petición

```
verify.routes.ts
│
├── Zod valida phoneNumber (regex E.164), context, campos KYC opcionales
└── Si pasa → fetchAllNetworkSignals()
    Si falla → HTTP 400 Bad Request
```

### Paso 4 — Las 3 APIs Nokia se llaman en paralelo

```
networkapi.service.ts
│
├── Promise.allSettled([       ← paralelo, si una falla las otras siguen
│     fetchKycMatch(),
│     fetchSimSwap(),
│     fetchNumberVerify()
│   ])
│
│   Cada llamada: POST https://mcp-eu.rapidapi.com
│   Headers: x-api-host: network-as-code.nokia.rapidapi.com
│            x-api-key:  <RAPIDAPI_KEY>
│   Protocolo: JSON-RPC 2.0 → method: "tools/call"
│
├── API 1 — KYC Match
│   Tool: "verifyKYCMatch"
│   Args: { phoneNumber, givenName, familyName, birthdate, ... }
│   Respuesta: { givenNameMatch: "true"/"false", familyNameMatch: ... }
│
├── API 2 — SIM Swap  (2 tools en paralelo)
│   Tool: "checkSimSwap"        → { swapped: true/false }
│   Tool: "retrieveSimSwapDate" → { latestSimChange: "2024-11-15T..." }
│
└── API 3 — Number Verification  (2 tools en paralelo)
    Tool: "getConnectivityStatus" → { connectivityStatus: "CONNECTED_DATA" }
    Tool: "getReachabilityStatus" → { reachable: true, connectivity: ["DATA"] }
```

### Paso 5 — Gemini AI analiza los resultados

```
gemini.service.ts
│
├── buildPrompt() convierte los datos Nokia a texto estructurado:
│
│   "Phone: +34612345678
│    Context: Bank account opening
│
│    Signal 1 - KYC Match: PARTIAL_MATCH (givenNameMatch=false)
│    Signal 2 - SIM Swap:  NOT_SWAPPED
│    Signal 3 - Number:    ACTIVE connectivity=CONNECTED_DATA
│
│    Scoring: SIM swapped → -35pts, KYC no match → -30pts ...
│    Return ONLY JSON: { score, level, explanation, signals, recommendation }"
│
├── Gemini 2.5 Pro procesa el prompt y devuelve JSON
│
├── Si respuesta vacía → reintento con prompt simplificado
└── Si falla → fallback rule-based (sin IA)
```

### Paso 6 — Backend responde al frontend

```
HTTP 200:
{
  phoneNumber:    "+34612345678",
  trust: {
    score:            75,
    level:            "HIGH",
    color:            "#00FF88",
    explanation:      "The phone shows no SIM swap activity...",
    signals: [
      { name: "KYC Match",          status: "WARN", weight: 0.40, detail: "..." },
      { name: "SIM Swap",           status: "PASS", weight: 0.35, detail: "..." },
      { name: "Number Verification", status: "PASS", weight: 0.25, detail: "..." }
    ],
    recommendation:   "APPROVE — identity verified",
    processingTimeMs: 1842
  },
  timestamp: "2025-06-15T10:30:00.000Z"
}
```

### Paso 7 — Frontend renderiza los resultados

```
App.tsx → setResult(data)

┌─ TrustScoreCard ──────────────────────────────────┐
│  [Ring SVG animado 75/100]  │  HIGH               │
│  stroke-dashoffset: 408→102 │  DECISION: APPROVE  │
└───────────────────────────────────────────────────┘

┌─ SignalChecks ─────────────────────────────────────┐
│  ● KYC Match       40%  PARTIAL_MATCH   [WARN]    │  ← fadeInUp 0ms
│  ● SIM Swap        35%  NOT_SWAPPED     [PASS]    │  ← fadeInUp 120ms
│  ● Number Verify   25%  CONNECTED_DATA  [PASS]    │  ← fadeInUp 240ms
└───────────────────────────────────────────────────┘

┌─ ExplanationPanel ─────────────────────────────────┐
│  ● GEMINI AI ANALYSIS              10:30:00        │
│  ──────────────────────────────────────────────── │
│  › The phone number shows no SIM swap activity... │
└───────────────────────────────────────────────────┘
```

---

## Diagrama de tiempos

```
t=0ms     Frontend → POST /api/verify

t=10ms    Backend recibe, valida con Zod

          ┌── KYC Match     ──┐
t=10ms    ├── SIM Swap      ──┤  Nokia MCP en paralelo (~400–800ms)
          └── Number Verify ──┘

t=850ms   3 resultados Nokia → buildPrompt()

t=850ms   Gemini recibe el prompt

t=1800ms  Gemini responde con JSON

t=1810ms  HTTP 200 → Frontend

t=1810ms  Ring SVG se anima, señales aparecen con stagger
```

---

## Manejo de errores

| Situación | Comportamiento |
|---|---|
| Nokia devuelve "Access denied" | La señal queda como `UNKNOWN`, Gemini recibe `UNAVAILABLE` y descuenta puntos |
| Gemini respuesta vacía (MAX_TOKENS) | Reintento con prompt simplificado |
| Gemini falla completamente | Fallback rule-based sin IA (mismo scoring determinista) |
| Validación Zod falla | HTTP 400 → error box rojo en el frontend |
| `MOCK_NETWORK_API=true` | Datos simulados, no se llama a Nokia (útil para demos) |

---

## Número sandbox Nokia NaC

Para pruebas en tiempo real sin un número real:

```
+99999991000
```

Respuestas del sandbox:
- **SIM Swap**: `swapped: true` (siempre swapeada)
- **KYC Match**: campos con `"false"` (nunca coincide en sandbox)
- **Connectivity**: `CONNECTED_SMS` (activo solo en SMS)

Score esperado con sandbox: **~25/100 — LOW** (SIM swap + KYC fail + sin DATA)

---

## API Endpoints

### `POST /api/verify`

```json
{
  "phoneNumber": "+34612345678",
  "context": "Bank account opening",
  "givenName": "John",
  "familyName": "Doe",
  "birthdate": "1990-01-01",
  "email": "john@example.com",
  "idDocument": "12345678A"
}
```

### `GET /api/health`

```json
{ "status": "ok", "geminiModel": "gemini-2.5-pro", "mockMode": false }
```

### `GET /api/diagnostics`

Testea la conectividad real con Gemini y Nokia MCP, lista las tools disponibles.

---

## Scoring rules (Gemini + fallback)

| Señal | Deducción | Estado |
|---|---|---|
| SIM swapeada recientemente | −35 pts | FAIL |
| KYC sin coincidencia | −30 pts | FAIL |
| Número inactivo en red | −25 pts | FAIL |
| KYC coincidencia parcial | −15 pts | WARN |
| Número activo solo SMS (sin DATA) | −10 pts | WARN |
| KYC sin campos proporcionados | −5 pts | WARN |
| Todo correcto | 0 pts | PASS |

| Rango | Nivel | Decisión |
|---|---|---|
| 80–100 | HIGH | APPROVE |
| 50–79 | MEDIUM | REVIEW |
| 20–49 | LOW | REJECT |
| 0–19 | CRITICAL | REJECT |
