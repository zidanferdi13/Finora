# Finora — REST API Specification

**Version:** 1.0  
**Base URL:** `/api/v1`  
**Format:** JSON  
**Authentication:** HTTP-only session cookie

## 1. Conventions

Request headers:
```http
Content-Type: application/json
Accept: application/json
```

Mutating requests wajib memakai CSRF mechanism.

Success:
```json
{
  "success": true,
  "data": {},
  "meta": null
}
```

Error:
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": []
  }
}
```

HTTP status: 200 success, 201 created, 204 no content, 400 bad request, 401 unauthenticated, 403 forbidden, 404 not found, 409 conflict, 422 validation, 429 rate limit, 500 internal error.

Jangan mengirim stack trace atau detail database ke client.

## 2. Authentication
| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/auth/register` | Create account if enabled |
| POST | `/auth/login` | Login and set session cookie |
| POST | `/auth/logout` | Revoke session |
| GET | `/auth/me` | Current user |
| GET | `/auth/sessions` | List user's sessions |
| DELETE | `/auth/sessions/:id` | Revoke owned session |

Register request:
```json
{
  "name": "Example User",
  "email": "user@example.com",
  "password": "StrongPassword123!"
}
```
Public registration must be configurable and can be disabled for private deployment.

Login request:
```json
{
  "email": "user@example.com",
  "password": "StrongPassword123!"
}
```
Never return password hash or raw session token.

## 3. Accounts
| Method | Endpoint |
|---|---|
| GET | `/accounts` |
| POST | `/accounts` |
| GET | `/accounts/:id` |
| PATCH | `/accounts/:id` |
| DELETE | `/accounts/:id` |

List filters: `type`, `isActive`, `page`, `limit`.

Create:
```json
{
  "name": "Bank Utama",
  "type": "BANK",
  "institution": "Example Bank",
  "accountNumber": "****1234",
  "currency": "IDR",
  "openingBalance": "5000000",
  "color": "#2563EB",
  "icon": "wallet"
}
```
Delete should deactivate/soft-delete rather than hard-delete account history.

## 4. Categories
- `GET /categories`
- `POST /categories`
- `GET /categories/:id`
- `PATCH /categories/:id`
- `DELETE /categories/:id`

Filters: `type=INCOME|EXPENSE`, `includeSystem=true`. System categories cannot be modified by ordinary users.

## 5. Transactions
- `GET /transactions`
- `POST /transactions`
- `GET /transactions/:id`
- `PATCH /transactions/:id`
- `DELETE /transactions/:id`

List filters: `startDate`, `endDate`, `accountId`, `categoryId`, `type`, `minAmount`, `maxAmount`, `page`, `limit`, `sort`.

Negative balance warning: `POST`/`PATCH /transactions` and `POST`/`PATCH /transfers` still save, but when an affected account's balance goes from >= 0 to < 0 the success response carries
```json
"meta": { "warnings": [{ "code": "NEGATIVE_BALANCE", "accountId": "UUID", "balance": "-20.00" }] }
```
`meta` stays `null` when there is nothing to warn about. An account that is already negative is not warned again. Negative balances are allowed (e.g. credit cards); this is advisory only.

Create:
```json
{
  "accountId": "UUID",
  "categoryId": "UUID",
  "type": "EXPENSE",
  "amount": "125000",
  "transactionDate": "2026-12-15T10:30:00+07:00",
  "description": "Belanja kebutuhan",
  "notes": "Catatan opsional"
}
```

Amount dikirim sebagai decimal string. Backend validasi ownership akun, kategori, tipe, dan nominal.

## 6. Transfers
- `GET /transfers`
- `POST /transfers`
- `GET /transfers/:id`
- `PATCH /transfers/:id`
- `DELETE /transfers/:id`

Create:
```json
{
  "sourceAccountId": "UUID",
  "destinationAccountId": "UUID",
  "amount": "500000",
  "transferDate": "2026-12-15T12:00:00+07:00",
  "description": "Pindah saldo"
}
```
Akun harus berbeda, dimiliki user yang sama, dan currency sama pada MVP. Transfer bukan income/expense.

## 7. Dashboard
- `GET /dashboard/summary?period=...`
- `GET /dashboard/recent-transactions`
- `GET /dashboard/expense-breakdown`
- `GET /dashboard/monthly-cashflow`

Example summary:
```json
{
  "totalBalance": "7500000",
  "totalIncome": "5000000",
  "totalExpense": "2500000",
  "netCashflow": "2500000",
  "currency": "IDR"
}
```

## 8. Budgets
- `GET /budgets`
- `POST /budgets`
- `GET /budgets/:id`
- `PATCH /budgets/:id`
- `DELETE /budgets/:id`
- `GET /budgets/:id/progress`
- `POST /budgets/:id/items`
- `PATCH /budgets/:id/items/:itemId`
- `DELETE /budgets/:id/items/:itemId`

## 9. Savings
- `GET /savings/goals`
- `POST /savings/goals`
- `GET /savings/goals/:id`
- `PATCH /savings/goals/:id`
- `DELETE /savings/goals/:id`
- `GET /savings/goals/:id/contributions`
- `POST /savings/goals/:id/contributions`
- `DELETE /savings/contributions/:id`

## 10. Debts
- `GET /debts`
- `POST /debts`
- `GET /debts/:id`
- `PATCH /debts/:id`
- `DELETE /debts/:id`
- `GET /debts/:id/payments`
- `POST /debts/:id/payments`
- `PATCH /debts/:id/payments/:paymentId`
- `DELETE /debts/:id/payments/:paymentId`

Linked payment transaction must be validated to prevent double-counting.

## 10a. Reports
- `GET /reports/period?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD&currency=IDR`
- `GET /reports/transactions.csv?startDate=...&endDate=...`

## 11. Audit & Health
- `GET /audit-logs/me`
- `GET /health`

Health response must not expose credentials, environment variables, or sensitive infrastructure details.

## 12. API Rules
1. All private endpoints require authentication.
2. User identity comes from session, not request body.
3. Validate inputs with Zod.
4. Send monetary values as decimal strings.
5. Never return password hashes or tokens.
6. Paginate list endpoints.
7. Keep errors consistent.
8. Audit important financial mutations.
9. Use soft delete where financial history exists.
