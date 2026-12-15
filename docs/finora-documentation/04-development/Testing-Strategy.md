# Finora — Testing Strategy

## Unit Tests
Test:
- Balance calculation.
- Income/expense aggregation.
- Transfer calculations.
- Budget progress.
- Savings progress.
- Debt outstanding balance.
- Input validation.
- Decimal serialization.

## Integration Tests
Test:
- Authentication and session lifecycle.
- Account CRUD.
- Category ownership.
- Transaction CRUD and soft delete.
- Transfer atomicity.
- Dashboard aggregate queries.
- Database constraints and migrations.

## Authorization / Negative Tests
Create User A and User B, then verify:
- A cannot read B account.
- A cannot update/delete B account.
- A cannot use B account in a transaction.
- A cannot use B private category.
- A cannot transfer between B accounts.
- A cannot read B budget, goal, or debt.
- Guessing UUID does not bypass ownership.

## End-to-End Tests
- Register/invite and login.
- Create account.
- Record income and expense.
- Transfer between accounts.
- Verify dashboard.
- Logout and verify session rejection.

## Deployment Tests
- ARM64 image build.
- Compose startup ordering.
- Migration failure prevents API startup.
- Container restart preserves DB data.
- Backup and restore.
- Tailscale HTTPS access.
- iPhone Safari responsive checks.

## Definition of Done
A feature is done only when requirements, validation, authorization, error handling, relevant tests, responsive UI, documentation, and migration (if needed) are complete.
