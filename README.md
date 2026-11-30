# CyberShield AI — Detect Before They Attack.

> **Intelligent, Explainable & Privacy-Preserving On-Device Cyber Threat Detection System**  
> Built by **ZeroDay Squad** for **NEXTGEN AI Hackathon** (Nov 30 – Dec 1, 2026)  
> **Primary Theme:** On-Device AI · **Secondary Theme:** AI for Social Impact

---

## 1. Problem Statement
Digital threats—phishing links, fraudulent SMS/WhatsApp messages, fake KYC/UPI alerts, and brand impersonation—disproportionately target students and everyday internet users. Existing security tools either return opaque `Safe / Unsafe` labels without clear reasoning or upload private messages directly to third-party cloud servers, creating privacy and offline-availability risks.

**CyberShield AI** solves this by running lightweight machine learning and heuristic inspection **100% locally on-device** (even with Wi-Fi turned off), redacting sensitive PII before any optional cloud verification, and generating clear, actionable explanations in plain language.

---

## 2. Architecture & Key Features

```
                   +----------------------------+
                   |    React + Tailwind UI     |
                   |  (Landing, Overview, URL,  |
                   |  Message, Intel, History)  |
                   +-------------+--------------+
                                 |
                                 v
+------------------------------------------------------------------+
|                   FastAPI Local Engine (:8000)                   |
|                                                                  |
|  1. On-Device PII Redactor (masks phones, emails, UPI, OTP, PAN) |
|  2. URL Analyzer: 20 lexical/brand features + RandomForest       |
|  3. Message Analyzer: TF-IDF + LogisticRegression + Span Tags    |
|  4. Local Threat Cache + SQLite History (cybershield.db)         |
|                                                                  |
|  [Offline Mode: Zero Outbound Network Calls]                     |
|  [Hybrid Mode (Optional): RDAP + TLS + VirusTotal + Gemini API]  |
+------------------------------------------------------------------+
```

### Core Capabilities
- **On-Device Offline Mode (Default):** Runs `RandomForestClassifier` (URLs) and `TfidfVectorizer + LogisticRegression` (SMS/WhatsApp/Emails) strictly locally with zero internet dependency.
- **On-Device PII Redaction Guard:** Masks phone numbers, emails, UPI IDs, PAN/Aadhaar patterns, Luhn-valid payment cards, OTP codes, and API tokens locally before any optional cloud synthesis.
- **Explainable Threat Scoring (`0–100`):** Highlights exact trigger words and embedded URLs in messages, lists 6 forensic URL cards, and explains *why* content was flagged with concrete remediation steps.
- **Optional Hybrid AI + Threat Intel Mode:** When enabled online, runs live TLS handshake inspection, RDAP domain-age lookup, HTTP redirect chain probing, optional VirusTotal v3 checks, and Gemini explanation synthesis over the PII-redacted summary.
- **Security Command Centre & Audit Log:** Real-time SQLite-backed metrics, 7-day Threat Intelligence charts, and searchable/filterable Scan History with full diagnostic report modals.

---

## 3. Tech Stack
- **Frontend:** React 18, Vite, Tailwind CSS (`@tailwindcss/forms`), React Router, Recharts
- **Backend:** Python, FastAPI, Uvicorn, Pydantic, HTTPX, SQLite
- **Machine Learning:** Scikit-learn (`RandomForestClassifier`, `TfidfVectorizer`, `LogisticRegression`), Joblib, `tldextract` (offline suffix list mode)
- **Optional Cloud Services:** Google Gemini API (`GEMINI_API_KEY`), VirusTotal v3 API (`VIRUSTOTAL_API_KEY`)

---

## 4. Quick Start (Local Demo)

### 1) Backend Setup
```powershell
cd "backend"
uv venv .venv
uv pip install --python .venv\Scripts\python.exe -r requirements.txt
.venv\Scripts\python.exe ml\train_models.py
.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

### 2) Frontend Setup
```powershell
cd "frontend"
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.  
*(Optional: copy `.env.example` to `.env` and add `GEMINI_API_KEY` / `VIRUSTOTAL_API_KEY` for Hybrid Online Mode. Never commit `.env`.)*

### 3) Run Automated Tests
```powershell
backend\.venv\Scripts\pytest.exe backend\tests\test_api.py -v
```

---

## 5. Hackathon Declarations (AI-Assisted Development & Third-Party Assets)
In compliance with NEXTGEN AI Hackathon rules:
- **Training Corpus:** Curated synthetic & domain-pattern corpus in `backend/ml/train_models.py` (160 URL samples across 20 lexical features; 96 phishing & benign message samples covering payroll, UPI, KYC, courier smishing, and routine alerts).
- **Libraries & APIs:** FastAPI, Scikit-learn, `tldextract`, HTTPX, React, Tailwind CSS, Recharts, Google Fonts (`Red Hat Text`, `Instrument Sans`, `Red Hat Mono`, `Material Symbols Outlined`), and optional Google Gemini / VirusTotal / RDAP endpoints.
- **AI Tools Used:** UI design tokens & base HTML layouts generated via Stitch; backend ML/API scaffolding, React integration, and test suite developed with Antigravity AI assistance during the hackathon build phase.
