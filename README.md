# Customer Feedback Intelligence System (CFIS)

> **AI-Powered Customer Complaint Analytics & Insights Platform**

A production-grade, full-stack web application that processes customer feedback CSV files through an intelligent pipeline: data cleaning → AI enrichment → analytics → executive insights.

---

## 🚀 Quick Start

### Prerequisites
- Node.js >= 18
- npm >= 9

### 1. Clone / Navigate to project
```bash
cd bi3
```

### 2. Backend Setup
```bash
cd backend
npm install
# Configure environment
copy .env .env.local   # Edit OPENAI_API_KEY if you have one
node server.js
# Server starts at http://localhost:5000
```

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev
# App opens at http://localhost:5173
```

### 4. Configure OpenAI (Optional)
Edit `backend/.env`:
```
Groq_API_KEY=sk-your-key-here
```
Without a key, the system uses the built-in **rule-based enrichment engine** (fully functional).

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    React Frontend (Vite)                     │
│  Dashboard | Upload | Analytics | AI Insights | Reports      │
│                     Tailwind CSS + Recharts                  │
└────────────────────┬────────────────────────────────────────┘
                     │ REST API (Axios)
┌────────────────────▼────────────────────────────────────────┐
│                 Express API Gateway (:5000)                  │
│  POST /api/upload  │  GET /api/analytics/*  │  GET /api/health│
└─────┬──────────────┴────────────────────────────────────────┘
      │
  ┌───▼──────────────────────────────────────────┐
  │           Microservice Pipeline              │
  │                                              │
  │  1. Upload Service                           │
  │     • Multer file parsing                    │
  │     • CSV → JSON via csv-parser              │
  │                                              │
  │  2. Data Cleaning Service                    │
  │     • Remove exact duplicates                │
  │     • Remove near-duplicates (>90% similar)  │
  │     • Remove empty / meaningless rows        │
  │     • Normalize timestamps (6 formats)       │
  │     • Validate ratings (1-5)                 │
  │     • Trim whitespace, handle nulls          │
  │                                              │
  │  3. AI Enrichment Service                    │
  │     • OpenAI GPT-3.5 (or rule-based)        │
  │     • Sentiment: Positive/Negative/Neutral   │
  │     • Category: Billing/App Bug/Delivery/... │
  │     • One-line summary                       │
  │     • Confidence score (0.0–1.0)            │
  │     • Severity: Critical/High/Medium/Low     │
  │     • Verification + correction layer        │
  │                                              │
  │  4. Reporting Service                        │
  │     • Analytics aggregation                  │
  │     • Trend analysis (daily/weekly)          │
  │     • Smart alert generation                 │
  │     • Executive insights                     │
  │     • Excel/PDF export                       │
  └───────────────────┬──────────────────────────┘
                      │
  ┌───────────────────▼──────────────────────────┐
  │          SQLite Database (better-sqlite3)     │
  │  Tables: feedback_analysis, upload_batches,  │
  │          ai_usage_log, alerts                │
  └──────────────────────────────────────────────┘
```

---

## 📁 Project Structure

```
bi3/
├── backend/
│   ├── server.js                    # API Gateway / Express entry
│   ├── .env                         # Environment config
│   ├── feedback.db                  # SQLite database (auto-created)
│   └── src/
│       ├── db/
│       │   └── database.js          # DB init + schema
│       ├── modules/
│       │   ├── upload/
│       │   │   └── uploadService.js # CSV parsing + orchestration
│       │   ├── cleaning/
│       │   │   └── cleaningService.js # Data cleaning logic
│       │   ├── ai/
│       │   │   └── aiService.js     # OpenAI + rule-based enrichment
│       │   └── reporting/
│       │       └── reportingService.js # Analytics + reports
│       └── middleware/
│           ├── uploadRoutes.js      # POST /api/upload
│           └── analyticsRoutes.js   # GET /api/analytics/*
│
├── frontend/
│   ├── index.html
│   ├── tailwind.config.js
│   └── src/
│       ├── api/
│       │   └── client.js            # Axios API client
│       ├── components/
│       │   ├── Sidebar.jsx
│       │   ├── Header.jsx
│       │   ├── StatCard.jsx
│       │   └── AlertBanner.jsx
│       ├── pages/
│       │   ├── Dashboard.jsx        # Main analytics dashboard
│       │   ├── FileUpload.jsx       # Drag-and-drop CSV upload
│       │   ├── Analytics.jsx        # Deep-dive charts + table
│       │   ├── AIInsights.jsx       # Executive insights + alerts
│       │   ├── Reports.jsx          # Excel/PDF download
│       │   └── AIUsageLog.jsx       # AI transparency log
│       ├── App.jsx
│       ├── main.jsx
│       └── index.css
│
└── sample_feedback.csv              # Sample data for testing
```

---

## 🌟 Features

### Core Pipeline
| Stage | Description |
|-------|-------------|
| **Upload** | Drag-and-drop CSV with progress bar, file validation, 10MB limit |
| **Cleaning** | Removes duplicates, meaningless rows, normalizes timestamps, validates ratings |
| **AI Enrichment** | Classifies sentiment, category, severity; generates summaries with confidence scoring |
| **Analytics** | 5 charts: Sentiment Pie, Category Bar, Severity, Source-wise, Ratings |

### 5 Killer Features
1. **Trend Analysis** — Daily/weekly complaint trends with KPI indicators (↑↓)
2. **AI Management Insights** — Auto-generated executive summary, key findings, recommendations
3. **Root Cause Analysis** — Collapsible hierarchy tree (Delivery → Late Delivery → Traffic)
4. **Smart Alert Engine** — Automatic alerts when thresholds exceeded (60% negative, 30% billing spike)
5. **Duplicate Intelligence** — Exact + near-duplicate detection with clustering analysis

### Reports
- **Excel Report** — All records + summary sheet (xlsx)
- **PDF Report** — Executive summary with AI insights (browser-generated via jsPDF)

### AI Transparency
- Full **AI Usage Log** page showing every prompt, output, verification note, and correction
- AI output validation layer that corrects invalid values before storage
- Confidence scoring on every prediction

---

## 🎨 Design System

| Token | Value |
|-------|-------|
| Primary | `#60A5FA` (Light Blue) |
| Secondary | `#A5F3FC` (Sky Blue) |
| Background | `#F8FAFC` |
| Cards | `#FFFFFF` with soft shadows |
| Border Radius | `16px` |
| Font | Inter (Google Fonts) |

---

## 📊 Database Schema

### `feedback_analysis`
| Column | Type | Description |
|--------|------|-------------|
| id | TEXT PK | UUID |
| timestamp | TEXT | Normalized YYYY-MM-DD HH:mm:ss |
| source | TEXT | app_store_review / support_ticket / survey_comment |
| rating | REAL | 1.0 – 5.0 |
| feedback_text | TEXT | Original feedback |
| sentiment | TEXT | Positive / Negative / Neutral |
| category | TEXT | Billing / App Bug / Delivery / Staff/Support / Other |
| summary | TEXT | AI-generated one-line summary |
| confidence_score | REAL | 0.0 – 1.0 |
| severity | TEXT | Critical / High / Medium / Low |
| upload_batch | TEXT | FK to upload_batches |

---

## ⚙️ API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/upload` | Upload & process CSV file |
| `GET` | `/api/upload/batches` | List upload history |
| `GET` | `/api/analytics` | Full analytics data |
| `GET` | `/api/analytics/feedback` | Paginated feedback list with filters |
| `GET` | `/api/analytics/insights` | AI executive insights |
| `GET` | `/api/analytics/root-causes` | Root cause tree |
| `GET` | `/api/analytics/duplicates` | Duplicate intelligence |
| `GET` | `/api/analytics/alerts` | Smart alerts |
| `GET` | `/api/analytics/ai-log` | AI usage log |
| `GET` | `/api/analytics/examples` | Representative examples |
| `GET` | `/api/analytics/report/excel` | Download Excel report |
| `GET` | `/api/health` | Service health check |

---

## 🧠 Design Decisions

### Why SQLite over PostgreSQL?
SQLite via `better-sqlite3` provides zero-configuration setup and synchronous APIs that simplify the codebase significantly. It's ideal for demo/development. The schema is PostgreSQL-compatible — switching requires only changing the DB driver.

### Why Rule-Based Fallback?
The system is fully functional without an OpenAI API key. The rule-based enrichment engine uses keyword matching and rating-based heuristics, making the system demo-able anywhere. OpenAI enrichment is an enhancement, not a dependency.

### Why Microservice-Inspired Architecture?
Each service (upload, cleaning, AI, reporting) is a separate module with a single responsibility. They communicate via function calls (not HTTP) for performance, but are designed to be extracted into separate processes easily.

### Confidence Scoring & Verification Layer
Every AI output is validated against allowed values before storage. Invalid enum values are corrected and logged. This prevents data corruption and demonstrates responsible AI usage.

---

## 🔮 Future Improvements

1. **PostgreSQL Integration** — Add pg driver with connection pooling
2. **Real-time Processing** — WebSocket progress updates during AI enrichment
3. **Multi-file Batch** — Process multiple CSV files simultaneously
4. **Custom Alert Rules** — UI to configure alert thresholds
5. **Email Notifications** — Send reports via SendGrid when processing completes
6. **Auth Layer** — JWT authentication for multi-tenant use
7. **LLM Fine-tuning** — Domain-specific model fine-tuned on customer feedback
8. **Kubernetes Deployment** — Docker containers per service with K8s orchestration

---

## 📝 Assumptions

1. CSV files contain `feedback_text` as the minimum required column
2. Rating values are on a 1-5 scale; values outside this range are set to null
3. Timestamps without timezone info are treated as UTC
4. Near-duplicate detection uses Dice coefficient > 0.90 threshold
5. OpenAI failures gracefully fall back to rule-based enrichment

---

*Built with ❤️ — Production-ready, Interview-ready*
