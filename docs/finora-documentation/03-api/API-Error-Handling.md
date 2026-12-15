# Finora — API Error Handling

## Error Envelope
```json
{
  "success": false,
  "error": {
    "code": "RESOURCE_NOT_FOUND",
    "message": "Resource not found",
    "details": []
  }
}
```

## Standard Codes
| Code | HTTP | Meaning |
|---|---:|---|
| VALIDATION_ERROR | 422 | Payload/query validation failed |
| BAD_REQUEST | 400 | Malformed request |
| UNAUTHENTICATED | 401 | Missing/invalid session |
| FORBIDDEN | 403 | Authenticated but action not allowed |
| RESOURCE_NOT_FOUND | 404 | Resource absent or not visible |
| CONFLICT | 409 | Duplicate or state conflict |
| RATE_LIMITED | 429 | Too many requests |
| INTERNAL_ERROR | 500 | Unexpected server failure |

For private resources, returning 404 instead of 403 can reduce resource enumeration where appropriate.

Never expose stack traces, SQL text, database credentials, or raw internal exceptions in production responses. Log a correlation/request ID and sanitized error context server-side.
