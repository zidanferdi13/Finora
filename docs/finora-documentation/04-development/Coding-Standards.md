# Finora — Coding Standards

## TypeScript
- Enable `strict`.
- Avoid `any`; use explicit types and safe narrowing.
- Validate environment variables at startup.
- Keep domain logic independent from HTTP request objects where practical.

## Backend
- Controller handles HTTP input/output.
- Service owns business rules and ownership checks.
- Zod validates body, params, and query.
- Use Prisma transactions for multi-record financial mutations.
- Use consistent error classes and centralized error middleware.
- Do not trust client-supplied user IDs.
- Do not log passwords, cookies, tokens, or financial secrets.

## Financial Data
- Prisma Decimal for money.
- API sends monetary values as decimal strings.
- Never use JS floating point for financial arithmetic.
- Define rounding and currency precision policy.
- Keep transfer, savings allocation, and debt payment semantics explicit.

## Frontend
- React + TypeScript + MUI.
- Mobile-first responsive layout.
- API client handles credentials and CSRF consistently.
- Show loading, empty, validation, and error states.
- Avoid putting session tokens in localStorage.
- Use accessible labels and keyboard-friendly controls.

## Git
- Never commit `.env`, dumps, private keys, or production data.
- Use focused commits.
- Include migration and tests with schema/business rule changes.
