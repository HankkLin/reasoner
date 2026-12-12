# Asterisk*

Find the hidden condition that changes a decision.

Asterisk is an interactive tool for checking rules, in development. Describe a guarantee, confirm the interpretation, then replay a case where it breaks. Change a rule to see whether the problem goes away.

## First demonstration

A student buys lifetime course access, adds a Pro subscription and later cancels Pro. When Pro expires, a proposed automation removes every Pro benefit, including the separately purchased course. Asterisk will show the exact step that violates the creator's guarantee and compare it with a policy that preserves access supported by another purchase.

This is a hypothetical creator policy. The example makes no claim about a defect in Whop.

## Project status

See [milestones](docs/PLAN.md), [acceptance tests](docs/VALIDATION.md) and [current progress](PROGRESS.md).

## Environment check

Use Node.js 24, the pinned Lean toolchain via Elan and installed Chrome. In a new checkout use `npm ci` for project-local dependencies. On the original Windows workstation start each shell with `. ./private/preflight-1211/activate.ps1` and use its matching locked install. Do not reinstall over a linked dependency tree.

Run `npm run verify -- --through m01` for cumulative checks. Replace m01 with the desired implemented milestone up to m14. Missing suites, skips and failures block promotion. Test releases and logs stay under ignored `.preview` paths and run on ephemeral loopback ports. The suite never switches the running preview.

## Local previews

- `npm run dev` starts the editable client at http://127.0.0.1:5173 and its API on 5174. Restart on server changes.
- From a clean commit run `npm run build` once, then `npm run activate -- <full-commit-hash>` and `npm run preview`. The stable URL is http://127.0.0.1:4173 with its API on 4174. Check `/api/health` on either port.
- Building a new ID leaves the default alone. Activate a tested ID to switch new visits or use `npm run activate -- rollback`. Existing versioned URLs keep their original frontend and API. Keep those builds on disk while in use.

## Following development

Completed features go to [develop](https://github.com/HankkLin/reasoner/tree/develop). Validated milestones go to [main](https://github.com/HankkLin/reasoner/tree/main) and receive [version tags](https://github.com/HankkLin/reasoner/tags). The initial documentation tag is m00.

## What the proof checks

[Policy.lean](formal/Policy.lean) proves that removing one membership for one user leaves a benefit available whenever another grant supports it. It also proves that repeating the removal has no further effect. It assumes correct purchase IDs, benefit mappings and expiry events. It cannot certify those inputs or a live account.

Builds use a clean Lake project with the pinned Lean version. The formal sources, build recipe and toolchain have a reviewed SHA-256 digest in `server/proof.ts`. Review any changes and update the binding before building a new policy. The Windows executable uses the shared Lean runtime, so leave the corresponding toolchain bin directory on PATH. `GET /api/verification` checks the local executable and reports its scope and source digest. If it is unavailable or mismatched, a replay cannot establish a proof.

## Read-only catalog checks

The demonstration runs locally without credentials. **Browse Whop** requests one page of [public products](https://docs.whop.com/api-reference/products/list-products). Select an experience list to suggest benefits, then review the mapping before replay. The account history is synthetic. No write operations are implemented.

Run `npm run verify:public` separately to compare a live product response with the fields rendered in Chrome. It stores only counts, file digests, revision, version and timing in ignored local evidence. An outage leaves the live check outstanding. Deterministic tests use synthetic responses.

Optional server environment variables are read at process startup. For **My catalog**, set `WHOP_CATALOG_KEY` and `WHOP_CATALOG_ACCOUNT_ID` for an authorized read-only account. For [sandbox](https://whop.com/blog/whop-sandbox/) [membership reads](https://docs.whop.com/api-reference/memberships/list-memberships), set separate `WHOP_SANDBOX_KEY` and `WHOP_SANDBOX_ACCOUNT_ID`. Never put keys in client variables or source files. The adapter requests version `2026-12-09-3` and returns only selected presentation fields. It does not use sandbox identities as replay subjects.
