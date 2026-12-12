# Code0 Usage Log

A record of how I used the [Code0 VS Code extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) while building Lena-Dena: what I asked, what it said, what I checked myself, and what changed as a result.

---

## Activity 1: Security review of authentication

- **Milestone:** 2 (Authentication)
- **Code0 feature used:** Chat → Security Reviewer specialist (Normal mode, report only)
- **Goal:** audit the auth code before building listings and bookings on top of it.

### Prompt
```
Use the Security Reviewer to audit the authentication feature of this MERN app before I build on it.

Files in scope:
- server/src/models/User.js
- server/src/utils/token.js
- server/src/middleware/auth.js
- server/src/middleware/rateLimit.js
- server/src/middleware/validate.js
- server/src/validators/auth.validators.js
- server/src/controllers/auth.controller.js
- server/src/routes/auth.routes.js
- client/src/api/axios.js
- client/src/context/AuthProvider.jsx

Check specifically:
1. Password handling: hashing, the bcrypt cost, the 72-byte limit, whether the hash can ever leak in an API response.
2. JWT: signing and verification, expiry, what happens for deleted users, how secret config is handled.
3. Privilege escalation: can a user set "role" or "email" through register or PATCH /api/auth/me?
4. User enumeration: do login and register reveal which emails exist, through message or timing?
5. Brute force: is the rate limiter correct behind a proxy (Render)?
6. NoSQL injection: can objects like {"$gt": ""} reach Mongoose queries?
7. Frontend: risks of storing the JWT in localStorage, and how 401 responses are handled.

For each finding give: severity (high/medium/low), file and line, a concrete attack scenario, and the smallest fix.
Report only. Don't change any files.
```

### What Code0 found
Code0 rated the overall risk **Medium**. It confirmed the core was sound: bcrypt hashing, field whitelists, `select:false` + `toJSON` stripping the hash, generic login errors with a dummy-hash timing defence, a required `JWT_SECRET`, and NoSQL-injection-safe queries (zod rejects `{"$gt": ""}` before it reaches Mongoose). It reported 8 findings:

| # | Severity | Where | Finding | Decision |
|---|----------|-------|---------|----------|
| HIGH-1 | High | `auth.controller.js` changePassword, `middleware/auth.js` | Changing the password doesn't revoke existing tokens, so a stolen token works for up to 7 days and can even change the password again | **Fixed**, differently from the suggestion (see below) |
| MED-1 | Medium | `client/src/api/axios.js`, `AuthProvider.jsx` | JWT in `localStorage` is readable by any XSS | **Deferred**, documented as a known limitation |
| MED-2 | Medium | `auth.controller.js` register | Register returns 409 for existing emails, which reveals who has an account | **Accepted risk**, documented |
| MED-3 | Medium | `auth.validators.js` | `.max(72)` counts characters, but bcrypt truncates at 72 *bytes*; login password length unbounded | **Fixed** |
| MED-4 | Medium | `auth.routes.js` | `PATCH /me/password` has no rate limit, so a stolen token can brute-force the current password | **Fixed** |
| LOW-1 | Low | `config/env.js` | `JWT_SECRET` length not enforced | **Fixed** |
| LOW-2 | Low | `auth.controller.js` updateMe | `Object.assign(req.user, req.body)` relies only on the validator to block `role` | **Fixed** (defence in depth) |
| LOW-3 | Low | `client/src/api/axios.js` | Any 401 logs the user out | **Rejected**, by design |

### Verification
- **Reproduced before fixing.** A regression test was written first for each fixable finding. All 4 new tests **failed** against the original code (`expected 200 to be 401`, `expected 400 to be 429`, ...), which confirmed the findings were real.
- **One example was inaccurate.** Code0's MED-3 attack (`'é'.repeat(72)`) is actually rejected already, because the password rules require an ASCII letter and a digit. The underlying bug is still real: `'a1' + 'é'.repeat(40)` is 42 characters but 82 bytes and was accepted. The test uses that input instead.
- **Read the cited code.** The line references in the report matched the code.
- After the fixes: **17/17 API tests pass**. Frontend lint and build are clean.
- **Manual browser check:** an existing session from before the change kept working (tokens without a version count as version 0). Changing the password in the UI keeps the user logged in, because the response carries a fresh token.

### What I changed or rejected, and why
- **HIGH-1:** Code0 suggested comparing the token's `iat` (issued-at, in whole seconds) with a `passwordChangedAt` date, with 1 second of slack. I used a **`tokenVersion` counter** instead. The JWT carries `v`, a password change increments it, and `protect` rejects any mismatch. This is exact: it has no 1-second window and no clock dependence, and the same mechanism could later power a "log out everywhere" button. `optionalAuth` applies the same check.
- **MED-3:** the password must be ≤ 72 UTF-8 bytes (checked with `TextEncoder`) and ≤ 128 characters. Login and current-password fields are capped at 256, so huge bodies never get bcrypt-hashed. The client form applies the same byte check.
- **MED-4:** added `passwordChangeLimiter`, 5 attempts per 15 minutes, keyed by **user id** rather than IP, so rotating IPs doesn't help. It is mounted after `protect`.
- **LOW-1:** the server refuses to start if `JWT_SECRET` is shorter than 32 characters.
- **LOW-2:** `updateMe` copies only an explicit list of editable fields, so a future change to the validator can't let `role` through. Also pinned JWT verification to `HS256`, the optional hardening Code0 mentioned.
- **MED-1 (deferred):** the frontend (Vercel) and API (Render) will be on different domains. An httpOnly cookie would then need `SameSite=None`, and browsers increasingly block third-party cookies. The mitigations in place are that React escapes all rendered text, the code has no `dangerouslySetInnerHTML`, `innerHTML` or `eval` (Code0 confirmed this), and HIGH-1 means a password change now evicts a thief. The README lists this as a limitation.
- **MED-2 (accepted):** a register response that can't be told apart only works with email verification, which is out of scope. Without it, a person signing up twice would get no explanation. The IP rate limit (20 per 15 minutes) slows bulk harvesting.
- **LOW-3 (rejected):** in this API, only the `protect` middleware returns 401, and only when the session is invalid. Logging out on 401 is the intended behaviour.

### Outcome
- 5 of 8 findings fixed, 1 deferred and 2 accepted or rejected, each with a reason.
- Test suite grew from 13 to 17 tests, including one regression test per fix.
- Commit: <!-- TODO: add hash after committing -->
- Learned: AI review output needs checking. One example attack was wrong even though the finding behind it was right, and the suggested fix for HIGH-1 had a weaker design than a simpler alternative.

**Evidence:** <!-- TODO: screenshot path, e.g. docs/code0/activity-1-security-review.png -->

---

## Activity 2: _(planned)_ Bug Hunter on booking overlap logic (Milestone 4)

## Activity 3: _(planned)_ Test Writer for booking API tests (Milestone 4/7)

## Activity 4: _(planned)_ PR Reviewer on the full branch before submission (Milestone 7)
