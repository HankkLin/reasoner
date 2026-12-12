# Implementation milestones

The first complete experience is a Whop creator reviewing a proposed revocation rule. A playable graduation planner demonstrates a second application. Additional examples use local data with visible source labels.

## Delivery sequence

| Tag | Deliverable | Exit condition |
| --- | --- | --- |
| m00 | Public documentation | Remote branches and baseline tag verified |
| m01 | React, Vite, Node, TypeScript and Vitest foundation | Independent stable and development health checks pass |
| m02 | Asterisk identity and gallery | Keyboard navigation, scenario reset, preview version and feedback available |
| m03 | Lean entitlement model | Shared benefit preservation and repeated revocation proved |
| m04 | Counterexample search | Faulty and corrected policies diverge on a reproducible history |
| m05 | Membership replay | Step through purchase, cancellation and expiration, then reverse a change |
| m06 | Local language parser | Extract, edit and confirm rules. Flag unsupported clauses |
| m07 | Whop adapters | Read authorized catalog, isolate sandbox memberships and handle outages |
| m08 | Flagship workflow | Complete the creator demonstration in 90 seconds |
| m09 | Graduation solver | Show earliest feasible completion or a blocking dependency |
| m10 | Playable gallery | Each secondary example supports a change and recalculation |
| m11 | Visual polish | Responsive layout and accessible evidence controls pass review |
| m12 | Validation | Record automated results and actual feedback separately |
| m13 | Resilience | Ten consecutive rehearsals succeed |
| m14 | Release candidate | Reproducible build, setup instructions and demo script verified |

Aim for m05 Friday evening, m08 Saturday lunchtime, m11 Saturday afternoon and m14 by Saturday 10 p.m. Eastern. Reserve time for a three-minute video. Cut optional live integrations before core verification or testing.

## Application behavior

- Use a warm neutral canvas and a high-contrast asterisk beside conditions that change the outcome. Selecting the mark reveals the evidence and underlying rule. Support keyboard activation, text labels and reduced motion.
- Parse scoped sentences locally. Show original text alongside editable interpretations. Unsupported conditions require correction. Editing a rule invalidates earlier confirmation and analysis.
- Validate scenarios with Zod. Include domain, facts, confirmed rules, assumptions and provenance. Return a verdict, supporting rule IDs, explanation, witness or counterexample, reversible repairs and evidence scope.
- Use Possible for a valid witness, Conflict for a demonstrated violation, Verified only for a matching machine-checked property and Unknown for incomplete input or exhausted computation.
- Provide POST /api/parse, /api/analyze and /api/repair. Provide GET /api/health, /api/verification, /api/whop/products and /api/whop/sandbox/memberships.

## Entitlement proof and replay

Represent grants for one user as pairs of membership and benefit IDs. Remove only matching membership grants on expiration. Disabling renewal alone retains paid access. Search short valid event histories for an example where removing every associated benefit causes a loss.

Prove in Lean that another surviving grant preserves the benefit after revocation, and that revoking the same membership twice has the same effect as once. Use the proved implementation in a fixed local executable accepting bounded JSON with a timeout. Never execute user-supplied code. Bind proof status to the exact policy version. The theorem covers the modeled operation only.

Import authorized product and experience metadata through a read-only server adapter. Ask the creator to confirm benefit mappings. Use isolated sandbox or labeled synthetic histories. Show source and freshness. Never send production membership changes or expose raw account responses.

## Other scenarios

Use bounded exact search with pruning and memoization for up to eight courses and six terms. Respect completed courses, strict prerequisite ordering, offering terms, capacity and the target term. Show an earliest schedule and independently validate it. Missing availability yields Unknown.

| Example | Editable test |
| --- | --- |
| String | Resolve incompatible graduation and internship eligibility dates |
| Bilt | Split 198 equally among three people, then raise a 60 cap to 66 |
| Peri | Assign seven students to five slots, then add two slots |
| Netlify | Compare pricing before and after preserving a grandfathered discount |
| Vert | Find a refund example separating purchase-date and delivery-date rules |

Distinguish local illustrations from working sponsor integrations.

## Independent testing

Use localhost ports 5173 and 5174 for development. Serve the stable preview on 4173 with its API on 4174. Route sessions to immutable matching frontend and backend revisions. Keep open sessions pinned until an explicit update. Provide reset and rollback. Test candidate builds separately before switching the default.

Store feedback locally outside Git with revision, scenario, severity, steps and expected behavior. Review at checkpoints. Immediately contain exposure or unusable builds. Fix broken core workflows before promotion and resolve secondary defects before final regression.
