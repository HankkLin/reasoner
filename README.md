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
