# Shadow Reconciliations

> A pre-close staging workspace that sits **before** your accounting system (Tally, Zoho Books, QuickBooks, etc.) — not a replacement for it.

## What It Does

Shadow Reconciliations helps finance teams reconcile high-volume transaction sources (payment gateways, bank statements, ERP exports) **before** they hit the general ledger. It handles the messy middle: uploading CSVs, matching 1:1 and 1:many transactions, flagging mismatches for review, and exporting a clean reconciliation report your auditors will love.

## v1 Features Implemented

| Area | Capability |
|------|------------|
| **Auth & RBAC** | JWT login; roles: `analyst` (read/write), `manager` (read/write), `auditor` (read-only). Mutating routes guarded by `require_roles`. |
| **Audit Trail** | Append-only `audit_logs` table capturing every upload, reconciliation run, mismatch resolve, comment, and settings change. Scoped `GET /api/audit-logs/`. |
| **Matching Engine** | • **Exact 1:1** (amount + date + reference)<br>• **Fuzzy 1:1** (amount/date tolerance + reference similarity)<br>• **Batch 1:Many (Pass A)** — groups orders by shared settlement reference; matches to single payout within 5% fee cap<br>• **Batch 1:Many (Pass B)** — sums orders on same date; matches to bank credit within `amount_tolerance` |
| **Column-Mapping Templates** | Save per-source mappings (`razorpay`, `amazon`, `erp`, `bank` …). One-click load on repeat uploads. |
| **Mismatch Review** | Mismatches persisted per run with `id`, `transaction_id`, `type`, `resolved`. Add comments (`POST /api/comments/`), resolve with notes (`PATCH /api/mismatches/{id}/resolve`). |
| **Exports** | `GET /export/reconciliation?format=csv\|json&source_a=...&source_b=...` — includes exact, fuzzy, **batch matches**, duplicates, unmatched, and comments. |

## Quick Local Setup

### Backend
```bash
cd backend
python -m venv .venv
.\.venv\Scripts\activate      # Windows
# source .venv/bin/activate   # macOS/Linux
pip install -r requirements.txt

# Create .env (do not commit)
cp .env.example .env
# Edit DATABASE_URL, SECRET_KEY

alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
# Open http://localhost:5173
```

## Sample CSVs for Demo

Located in `backend/tests/data/`:

| File | Source | Description |
|------|--------|-------------|
| `razorpay_orders_sample.csv` | `orders` | 9 rows: 3× `SETL_1001` (₹10,000 gross), 2× same-date (₹4,500), 1 exact (`INV_201`), 1 fuzzy (`ORD_3001`), 1 duplicate, 1 unmatched |
| `razorpay_payouts_sample.csv` | `bank` | 5 rows: net payout ₹9,764 (2.36% deduction on `SETL_1001`), ₹4,499.50 (₹0.50 rounding test), exact/fuzzy matches, 1 unmatched |

### Expected Reconciliation Outcome

| Match Type | Orders Involved | Bank/Payout | Result |
|------------|-----------------|-------------|--------|
| **Batch Pass A** | 3 orders `SETL_1001` (₹10,000) | ₹9,764 | ✅ Batch match, deduction ₹236 (2.36%) |
| **Batch Pass B** | 2 orders 2025-01-20 (₹4,500) | ₹4,499.50 | ✅ Batch match, variance ₹0.50 |
| **Exact 1:1** | `INV_201` (₹1,250) | ₹1,250 | ✅ Exact match |
| **Fuzzy 1:1** | `ORD_3001` (₹5,500) | ₹5,498 | ✅ Fuzzy match (₹2 diff within default tolerance) |
| **Duplicate** | `ORD_3001` ×2 | — | ⚠️ Flagged as duplicate on orders side |
| **Unmatched (A)** | `UNMATCHED_001` (₹1,800) | — | ❌ Stays unmatched |
| **Unmatched (B)** | — | `UNMATCHED_BANK_001` (₹5,000) | ❌ Stays unmatched |

## Notes

- The engine **never modifies** your source data — it only produces a reconciliation report.
- All mutating actions require `analyst` or `manager` role; `auditor` can view everything but change nothing.
- `backend/.env` is **not committed** — each environment must provide its own `DATABASE_URL` and `SECRET_KEY`.
- Alembic migrations are the source of truth for schema; run `alembic upgrade head` on every deploy.

---

Built for finance teams who want audit-grade reconciliation **before** the books close.