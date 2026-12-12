# Asterisk*

Find the hidden condition that changes a decision.

Asterisk is a planned interactive tool for checking rules. Describe a guarantee, confirm the interpretation, then replay a case where it breaks. Change a rule to see whether the problem goes away.

## First demonstration

A student buys lifetime course access, adds a Pro subscription and later cancels Pro. When Pro expires, a proposed automation removes every Pro benefit, including the separately purchased course. Asterisk will show the exact step that violates the creator's guarantee and compare it with a policy that preserves access supported by another purchase.

This is a hypothetical creator policy. The example makes no claim about a defect in Whop.

## Project status

The toolchain is ready. No application is runnable yet. See [milestones](docs/PLAN.md), [acceptance tests](docs/VALIDATION.md) and [current progress](PROGRESS.md).

## Environment check

Use Node.js 24 and Elan. From the repository root run `npm ci`, `npm test`, `lean --version` and `lake --version`. Elan reads the pinned version from lean-toolchain. On Windows reopen the terminal after installing Elan. The local browser smoke test used Playwright with the installed Chrome channel. Environment checks require no Whop credentials.

## Following development

Completed features go to [develop](https://github.com/HankkLin/reasoner/tree/develop). Validated milestones go to [main](https://github.com/HankkLin/reasoner/tree/main) and receive [version tags](https://github.com/HankkLin/reasoner/tags). The initial documentation tag is m00.
