# Finora — Project Structure

```text
finora/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── migrations/
│   ├── src/
│   │   ├── config/
│   │   ├── middleware/
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   ├── users/
│   │   │   ├── accounts/
│   │   │   ├── categories/
│   │   │   ├── transactions/
│   │   │   ├── transfers/
│   │   │   ├── dashboard/
│   │   │   ├── budgets/
│   │   │   ├── savings/
│   │   │   ├── debts/
│   │   │   └── audit/
│   │   ├── common/
│   │   ├── app.ts
│   │   └── server.ts
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   ├── layouts/
│   │   ├── modules/
│   │   ├── services/
│   │   └── theme/
│   ├── Dockerfile
│   └── package.json
├── nginx/
│   └── default.conf
├── docs/
├── docker-compose.yml
├── .env.example
├── .gitignore
└── README.md
```

Backend module convention:
- `*.routes.ts`: route definitions.
- `*.controller.ts`: HTTP boundary.
- `*.service.ts`: business logic and authorization.
- `*.validation.ts`: Zod schemas.
- repository/data access layer where query complexity warrants it.

Frontend convention:
- Feature-oriented modules.
- Shared API client.
- Centralized theme and layouts.
- Reusable form, table, loading, empty, and error states.
