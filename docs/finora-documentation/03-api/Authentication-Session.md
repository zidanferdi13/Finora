# Finora — Authentication & Session Contract

## Login
1. Validate email/password payload.
2. Apply rate limiting.
3. Fetch active user by normalized email.
4. Verify Argon2id password hash.
5. Generate cryptographically random opaque token.
6. Store token hash, user ID, expiry, creation metadata.
7. Set raw token in HTTP-only cookie.
8. Return safe user profile only.

## Session Validation
- Read cookie.
- Hash supplied token.
- Find matching non-revoked, non-expired session.
- Confirm user remains active.
- Update `lastUsedAt` according to an efficient policy.
- Populate trusted request user context.

## Logout
- Revoke current session in DB.
- Clear cookie with matching attributes.
- Reject token on subsequent requests.

## Cookie
`HttpOnly; Secure; SameSite=Lax; Path=/` with expiry/Max-Age policy. Secure is required in production HTTPS.

## CSRF
Use a CSRF token mechanism for state-changing requests and validate request origin. GET/HEAD must not mutate data.

## Session Management
Support listing and revoking sessions belonging to current user. Do not reveal raw session tokens. Session IDs must be ownership-checked.

## Security
- Never store raw token in DB or logs.
- Never store token in localStorage.
- Rotate session after authentication/privilege changes.
- Define idle and absolute expiry.
- Revoke sessions when password changes or account is disabled, according to policy.
