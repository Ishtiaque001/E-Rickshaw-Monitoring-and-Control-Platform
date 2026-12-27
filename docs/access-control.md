# Pothchola Access Control

## Authentication and authorization

| Feature | Admin | Operator | Verifier | Owner |
|---|---|---|---|---|
| Login and logout | Yes | Yes | Yes | Yes |
| View own account | Yes | Yes | Yes | Yes |
| Create staff accounts | Yes | No | No | No |
| Edit staff details | Yes | No | No | No |
| Activate/deactivate ordinary accounts | Yes | No | No | No |
| View audit logs | Yes | No | No | No |
| View own owner profile | No | No | No | Yes |

## Security decisions

- Public registration creates OWNER accounts only.
- Administrators can create OPERATOR and VERIFIER accounts.
- General user editing cannot change roles or passwords.
- Administrators cannot deactivate themselves or other admins.
- Password hashes are excluded from API responses.
- JWT and role guards protect restricted APIs.
- Redis manages token revocation and rate limiting.
- Audit logs are read-only and restricted to administrators.
- CI security tests use temporary Docker databases.