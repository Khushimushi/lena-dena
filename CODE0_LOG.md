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
- Commit: `e456c15` (fix: address Code0 security review)
- Learned: AI review output needs checking. One example attack was wrong even though the finding behind it was right, and the suggested fix for HIGH-1 had a weaker design than a simpler alternative.
---

## Activity 2: Edge-case tests for listings and image uploads

- **Milestone:** 3 (Marketplace and listings)
- **Code0 feature used:** Chat → Test Writer specialist (Normal mode, each file edit approved)
- **Goal:** find behaviour in the listings and upload API that the 17 existing tests don't cover, and catch bugs before bookings are built on top of items.

### Prompt
```
Use the Test Writer to find gaps in the API tests for the listings and image upload feature.

Code under test:
- server/src/controllers/item.controller.js
- server/src/controllers/image.controller.js
- server/src/validators/item.validators.js
- server/src/validators/common.validators.js
- server/src/services/image.service.js
- server/src/middleware/upload.js
- server/src/routes/item.routes.js, server/src/routes/image.routes.js

Existing tests: server/tests/items.test.js (helpers in server/tests/helpers.js, in-memory MongoDB set up in server/tests/setup.js).

Steps:
1. Compare the code with the existing tests. List the behaviours and edge cases that are NOT tested yet, ranked by risk (e.g. upload limits, PATCH validation, invalid ObjectIds, pagination past the last page, min/max price edges, paused items in /mine vs browse, image ownership on PATCH).
2. Write tests for the top 6-8 gaps in a new file, server/tests/items.edge.test.js, in the same style as items.test.js (vitest + supertest, the createUser/authHeader helpers).
3. Run them with `npm test` from inside the server folder (the in-memory MongoDB binary is only found from there).
4. Don't modify any file under server/src. If a test fails because the code is wrong, keep the test, mark it with `it.fails` or explain it, and report it as a bug with the file and line.

Finish with: the gaps you found, the tests you added, the test run output, and any bugs you found.
```

- **Provider:** free OpenRouter model. Every file write and command was approved by hand; read-only commands one at a time, never "Allow always".

### What Code0 found
Code0 ranked the untested behaviour by risk:
1. **Upload limits (high):** the 5 MB per-file cap, the maximum of 5 files per request, and an upload with no files.
2. **Image ownership on PATCH (high):** ownership was only tested on create. An owner could try to attach *another user's* photo ids when editing a listing.
3. **PATCH validation (medium):** an empty body, and an invalid ObjectId in `:id`.
4. **Missing ids (medium):** GET and DELETE of a valid id that doesn't exist should return 404.
5. **Price edges (medium):** 0 and 100001 rejected, 1 and 100000 accepted; `minPrice > maxPrice` rejected.
6. **Pagination edges (medium):** page 0, limit 0 and 101, and a page past the last one.

It correctly noted that the non-image upload and paused-items visibility were already covered, and didn't duplicate them. **It found no bugs in the application code:** all new tests passed against the existing implementation.

### Verification
Code0's tests went through **three drafts**, each reviewed against the source before allowing the write.

**Draft 1 (rejected): 5 of 12 tests were broken or redundant.**
| Problem | Why it mattered |
|---|---|
| `makePng` imported from `helpers.js`, which doesn't export it | The whole file would have crashed on import |
| `.attach('images', ...files)` | Wrong use of the supertest API: only one file would be sent, so the 5-file limit was never tested |
| Page past the last page expected **400** | Wrong expectation. An empty page with 200 is the intended design, since items can be deleted between page loads |
| `await createUser().token` | Reads `.token` from a Promise, giving `undefined`. One test would pass by luck, another fail with 401 instead of 403 |
| "Image ownership on PATCH" test | Actually tested a stranger editing (already covered), not the real gap |
| "Fake image" and "paused items" tests | Duplicates of existing tests |

**Draft 2 (rejected):** fixed all of the above and added the requested gaps (empty PATCH, missing ids, upload with no files, `minPrice > maxPrice`), but removed the `Item` import that the ownership test still used. It would have failed with `ReferenceError: Item is not defined`.

**Draft 3 (accepted):** one-line import fix. Then:
- Ran `npm test` independently: **49/49 pass** (34 existing + 15 new).
- **Mutation check:** temporarily deleted the `assertImagesBelongTo` call in `updateItem`. Exactly the new PATCH ownership test failed (1 failed, 14 passed). With the code restored, all pass. This proves the test actually guards that rule rather than passing by accident.
- Two inaccuracies in Code0's report: it called the total "17 existing + 15 new" (there were 34 existing tests), and it blamed a failed first run on `npm test` "not accepting file arguments". The real cause was its malformed `cd` path (`C:\Users\hp\OneDrive/Desktop/...`).

### What I changed or rejected, and why
- Rejected draft 1 and draft 2 with specific feedback, rather than accepting them and fixing the code afterwards, so the review stayed visible in the conversation.
- Kept the "empty page past the end returns 200" behaviour and had the test assert it, instead of changing the API to match Code0's assumption.
- Asked Code0 to keep its tests in a separate file (`items.edge.test.js`) and to leave `server/src` untouched, so its contribution is easy to identify and couldn't silently "fix" code to make tests pass.

### Outcome
- 15 new edge-case tests; suite grew from 34 to **49 passing tests**.
- No application bugs found, which is a useful result in itself: the upload limits, ownership checks and validation behave as designed at their boundaries.
- Commit: `1d5eaaa` (test: edge-case tests for listings and uploads)
- Learned: AI-written tests need the same review as AI-written code. Plausible-looking tests can import things that don't exist, misuse the test library, or assert the wrong behaviour. A test that passes proves little until you've seen it fail against broken code.

---

## Activity 3: Bug Hunter on the booking feature (Milestone 4)

### Prompt
```
Act as a bug hunter on the booking feature of this Express/Mongoose app. Focus on:
server/src/services/booking.service.js, server/src/validators/booking.validators.js,
server/src/controllers/booking.controller.js, server/src/utils/dates.js.

Look for: date overlap mistakes (inclusive end dates, back-to-back bookings), off-by-one
day counts, time-zone bugs around "today" (server uses Asia/Kolkata), invalid status
transitions, authorization gaps (who can see/change a booking), race conditions, and
price calculation errors.

Rules: do NOT edit anything in server/src. For each suspected bug, give file:line, a
concrete scenario, and a failing Vitest + supertest test in a new file
server/tests/bookings.bugs.test.js (use helpers from tests/helpers.js). Then run
`npm test` with the working directory set to the server folder and report which tests fail.
If something is not actually a bug, say so.
```
- **Provider:** free OpenRouter model, every file write and command approved by hand.

### What Code0 found
**One real bug:** `createBookingRequest` checked for a duplicate pending request and then created the booking as two separate steps. If the same renter sent the same request twice at once (a double-click, or two tabs), both passed the check and two identical requests were created. Code0 wrote this up as an `it.fails` test, documenting the bug without breaking the suite.

The overlap logic (inclusive end dates, back-to-back bookings), day counts, leap days, month and year boundaries, status transitions, contact-detail hiding and the price snapshot all held up. Code0 wrote tests confirming them and found nothing wrong.

### Verification
- **Reproduced the bug independently** with a throwaway test: 10 runs of two simultaneous identical requests gave duplicates in **9/10**. So it's real, and also timing-dependent.

**Draft 1 (rejected): 25 tests, many broken or redundant.** I checked each claim by running it:

| Problem | Evidence |
|---|---|
| `require('../src/services/booking.service.js')` in an ES-module project | Ran it: throws `OverwriteModelError` (Mongoose models compiled twice) |
| Two "overlapFilter" tests never asserted on the filter's output; one had no assertions at all | Would pass whatever the code did |
| A test created an item with description `'Desc'` | Ran it: 400 (minimum 10 characters), so the test would crash |
| Expected `bookingVersion` to be `undefined` before any accept | The schema defaults it to `0` (checked) |
| A test titled "rejects..." that expected 201 | Mislabeled |
| 10 tests duplicated `bookings.test.js` | Same scenarios, same assertions |

**Draft 2 (accepted):** 16 tests, all issues fixed. The first full run then showed the problem with timing-based tests: the race happened not to trigger, so `it.fails` reported *"Expect test to fail"*. A test that depends on timing can't stay in the suite while the bug exists.

### What I changed or rejected, and why
- **Fixed the bug** (`booking.service.js`): creating a request now runs in a MongoDB transaction that first increments the item's `bookingVersion`. This is the same pattern already used for accepting, so two simultaneous requests for one item conflict, MongoDB retries one, and the retry sees the duplicate (409).
- **Rejected Code0's first suggested fix:** a unique partial index on `{ item, renter, status: 'pending' }`. That would also block a renter from holding two pending requests for the same item on *different, non-overlapping* dates (e.g. a tent for two separate weekends), because a unique index can only compare exact values, not date ranges. I took its second suggestion, the transaction with retry, which also keeps request and accept on one mechanism.
- Minor inaccuracy in Code0's report: it listed "price snapshot" among the tests removed as duplicates, but its file still contains that test (correctly: it isn't covered elsewhere).
- Turned Code0's `it.fails` into a normal `it`. It now passes in **5/5** runs, where the bug used to appear in 9/10.
- Adjusted Code0's `bookingVersion` test, since requests now increment the counter too: it now asserts "accept adds 1" instead of exact values.
- Removed an unused import left from the deleted tests.

### Outcome
- 1 real concurrency bug found and fixed; 16 new tests; suite grew from 65 to **81 passing**.
- Commit: `ad62ac9` (fix: prevent duplicate booking requests from concurrent submits)
- Learned: Code0 was good at spotting the *pattern* (check-then-act is the same race we had already fixed for accepting, but missed for creating). It was weak at writing reliable tests for it. Concurrency tests are timing-dependent, so the bug has to be reproduced several times and the fix checked over repeated runs, not a single green run.

## Activity 4: _(planned)_ PR Reviewer on the full branch before submission (Milestone 7)
