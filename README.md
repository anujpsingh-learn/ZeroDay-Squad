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
- **True In-Browser On-Device ML (Default — Zero Network Calls):** Trained Scikit-learn `RandomForestClassifier` (140 trees) and `TfidfVectorizer + LogisticRegression` weights are exported via `backend/ml/export_browser_models.py` into a 92 KB bundle (`frontend/src/engine/model_weights.js`) and executed directly inside the browser tab with **0 backend or internet requests**—even when hosted statically on Vercel.
- **Offline-First PWA (`Service Worker` + `localStorage`):** `frontend/public/sw.js` and `manifest.webmanifest` cache the web app and ML model locally so CyberShield AI reloads and scans even in Airplane Mode.
- **Chrome Extension (`extension/` — Manifest V3):** `CyberShield AI Guard` runs the exact same 92 KB on-device engine to scan the active browser tab URL or right-clicked text/links completely offline.
- **On-Device PII Redaction Guard:** Masks phone numbers, emails, UPI IDs, PAN/Aadhaar patterns, Luhn-valid payment cards, OTP codes, and API tokens locally before any optional cloud synthesis.
- **Explainable Threat Scoring (`0–100`):** Highlights exact trigger words and embedded URLs in messages, lists 6 forensic URL cards, and explains *why* content was flagged with concrete remediation steps.
- **Optional Hybrid AI + Threat Intel Mode:** When connected to the FastAPI backend (`:8000`) and toggled to Hybrid mode, runs live TLS handshake inspection, RDAP domain-age lookup, HTTP redirect chain probing, optional VirusTotal v3 checks, and Gemini explanation synthesis over the PII-redacted summary.

### Load the Chrome Extension (10-Second Demo Setup)
1. Open `chrome://extensions` in Chrome or Edge and enable **Developer mode**.
2. Click **Load unpacked** and select the `extension/` folder in this repository.
3. Visit any page (or turn off Wi-Fi!) and click the **CyberShield AI Guard** toolbar icon, or right-click any link/text → **Scan with CyberShield AI (On-Device)**.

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
