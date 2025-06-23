# Product Requirements Document (PRD)

## 🚀 Product Name: Shadow Reconciliations
Automated, collaborative, and transparent reconciliation engine for modern finance teams

---

## 1. 🧠 Problem Statement
Finance teams regularly reconcile internal ledgers with external records (e.g. bank statements, ERP exports, payment gateways). This process is:

- Manual (copy-pasting from spreadsheets)
- Error-prone (human mistakes, overlooked discrepancies)
- Time-consuming (multiple days per close)
- Opaque (no audit trail, hard to track who did what)
- Non-collaborative (fragmented communication)

**⚠️ Impact:** Missed discrepancies, audit risks, delayed closes, and team frustration.

---

## 2. 🎯 Goals & Success Metrics

### 🎯 Product Goals
- Automate reconciliations to drastically reduce manual effort.
- Detect mismatches between internal and external sources accurately.
- Enable in-platform resolution workflows (commenting, assignment, approval).
- Ensure every action is auditable for compliance.
- Provide APIs and flexible ingestion methods.

### 📊 Success Metrics (MVP Targets)
| Metric                    | Target                  |
|--------------------------|-------------------------|
| Time to reconcile        | ↓ 80% from baseline     |
| Mismatch detection accuracy | ≥ 99%                |
| Resolution time          | ≤ 2 business days (90%+)|
| Adoption                 | 100% of pilot finance teams |
| Satisfaction (NPS)       | ≥ 40                    |

---

## 3. 🔧 Core Features (MVP Scope)

### 🗂 A. Data Ingestion
- Upload CSVs for internal and external sources.
- Column mapping UI (date, amount, reference, etc.).
- Backend validation of data schema and consistency.

### ⚙️ B. Reconciliation Engine
- Match transactions using rules (amount, date proximity, reference).
- Handle one-to-one, one-to-many matches.
- Flag:
  - Unmatched transactions
  - Duplicates
  - Suspicious patterns (e.g. same amount, wrong reference)

### 🚨 C. Mismatch Management
- View mismatches with context (side-by-side transaction data).
- Add comments.
- Assign to team members.
- Status tracking: Open → In Review → Resolved.

### 📑 D. Audit Trail & Reporting
- Action logs: upload, match, resolve, comment.
- Generate exportable reports (CSV, PDF).
- Time-stamped audit logs for compliance.

### 🧑‍🤝‍🧑 E. Collaborative UI
- Dashboard: reconciliation status per account or source.
- Real-time mismatch updates.
- Notification system (assigned items, status changes).

---

## 4. 👥 User Roles & Workflows

### 👤 Roles
- **Analyst:** Uploads data, maps columns, initiates reconciliation, proposes resolution.
- **Manager:** Approves/overrides resolutions, manages teams.
- **Auditor:** Read-only access to logs and reports.

### 🔁 Workflows
```
[Upload CSVs] → [Map Columns] → [Run Reconciliation] → [Review Mismatches] → [Assign/Comment/Resolve] → [Approve Resolution] → [Export Reports]
```

---

## 5. 🧱 System Architecture

### 🖼 A. High-Level Diagram
```
[User (UI)] 
   ↓
[React Frontend]
   ↓ REST APIs / WebSockets
[FastAPI Backend] 
   ↔ [PostgreSQL DB]
   ↔ [Reconciliation Engine]
```

### 🔌 B. Key API Endpoints
- `POST /upload` — Upload CSV
- `POST /map-columns` — Map and validate
- `POST /reconcile` — Run matching engine
- `GET /mismatches` — List current mismatches
- `POST /mismatches/{id}/comment`
- `POST /mismatches/{id}/assign`
- `POST /mismatches/{id}/resolve`
- `GET /audit-log`
- `GET /report`

---

## 6. 🧰 Tech Stack

### Backend
- **Language:** Python
- **Framework:** FastAPI
- **Database:** PostgreSQL
- **ORM:** SQLAlchemy or Tortoise ORM
- **Task Queue:** (Optional) Celery for async tasks

### Frontend
- **Framework:** React (or Next.js)
- **UI Library:** Shadcn/UI (Tailwind + Headless UI)

### Other
- **Auth:** JWT, role-based access
- **Real-Time:** WebSockets or polling
- **Deployment:** Docker + Render/AWS
- **Testing:** Pytest, Jest, CI pipeline

---

## 7. 📅 Milestones & Timeline
| Milestone                | Duration | Description                                 |
|--------------------------|----------|---------------------------------------------|
| 1. Setup & Auth          | 1 week   | FastAPI, DB, user login, JWT roles          |
| 2. File Upload + Mapping | 1 week   | Upload CSV, map to schema, validate         |
| 3. Reconciliation Engine | 1 week   | Matching logic, mismatch DB schema          |
| 4. Mismatch UI           | 1 week   | React components for review, resolve        |
| 5. Audit Trail + Exports | 1 week   | Logging actions, download reports           |
| 6. Polish & Feedback     | 1 week   | Bug fixes, UI tweaks, pilot feedback        |
| (Optional) 7. Integrations | 2+ weeks | ERP, bank APIs, fuzzy AI matching         |

---

## 8. 🔮 Future Considerations
- 🌐 API Integrations: NetSuite, SAP, Plaid, Stripe, etc.
- 🧠 AI Matching: Use LLMs or ML models for complex matches
- 📱 Mobile: Lightweight web app for mobile views
- ✅ Compliance: GDPR/SOC2 checklists
- 📚 Knowledge Base: Auto-suggest common resolutions from past matches
- ⚡ Bulk Actions: Resolve, ignore, or reassign in batch
- 🛡️ Security: Audit-focused permissions and token rotation

---

## 🧩 Final Notes for Prompting Tools (Cursor, Vibe)
- 🧠 Developer Agents should always:
  - Read this PRD from top to bottom.
  - Respect roles/workflows (e.g., who can resolve mismatches).
  - Validate CSV headers before processing.
  - Store all reconciliation actions in the audit log.
  - Match transactions by amount + date proximity + reference by default.
  - Keep the backend stateless and RESTful (JWT, FastAPI).
  - Save this PRD as `PRD.md` at the root of the Cursor project. It should persist across sessions and be available to all AI agents and teammates for planning, prompting, and code generation. 