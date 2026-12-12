# Acceptance and promotion checks

At every feature checkpoint test changed behavior. For milestone promotion run all applicable type checks, unit tests, integration tests, production build, health checks and browser smoke tests. Review staged content and browser bundles for secrets. Recompile Lean on formal model changes. Record unavailable checks as outstanding.

## Automated scenarios

- Memberships — Lifetime alone, Pro alone, both together, renewal disabled, either purchase removed, both removed, duplicate event, unrelated membership and unknown state. Compare small exhaustive histories with an independent reference implementation.
- Lean — Clean build, both theorems, inspect dependencies with #print axioms, reject unfinished proofs and custom axioms. Confirm a faulty policy fails the property. Compare executable results to reference cases. Exercise timeout and version mismatch.
- Language — At least 30 cases covering paraphrases, negation, dates, quantities and ambiguity. Target 90% supported extraction. Block unresolved material clauses and invalidate stale results.
- Whop — Pagination, missing fields, credential failure, rate limits, timeout, cancellation at period end, one-time purchases, environment isolation and offline recovery.
- Graduation — Completed requirements, prerequisite chains, cycles, unavailable terms, capacity, impossible deadline, missing information and corrected prerequisites. Compare small instances with brute force.
- Browser — Use Playwright for membership confirmation and repair, mapping changes, graduation, all gallery examples, offline mode, feedback and preview pinning across an update. Review 1440×900, 1366×768, 1280×720 and mobile layouts.

## Release checks

Target local analysis under 500 ms, Lean evaluation under two seconds and recovery from external failure within five seconds. Complete ten consecutive rehearsals without critical errors, broken interactions or production writes.

Invite one creator, two students and one technical reviewer to test without coaching. Record whether at least three understand the premise within 15 seconds and repair the sample failure within 90 seconds. Ask both students to explain the graduation blocker and the creator for one real example. Record observed outcomes only, without identifying information.

The flagship replay must preserve independently purchased courses and remove Pro-only benefits. Show the proof boundary, switch to graduation and explain the proposed creator subscription. Keep a verified offline build for the final rehearsal.
