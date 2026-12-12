# Asterisk*

Find the hidden condition that changes a decision.

Asterisk is a planned interactive tool for checking rules. Describe a guarantee, confirm the interpretation, then replay a case where it breaks. Change a rule to see whether the problem goes away.

## First demonstration

A student buys lifetime course access, adds a Pro subscription and later cancels Pro. When Pro expires, a proposed automation removes every Pro benefit, including the separately purchased course. Asterisk will show the exact step that violates the creator's guarantee and compare it with a policy that preserves access supported by another purchase.

This is a hypothetical creator policy. The example makes no claim about a defect in Whop.

## Project status

This is the planning release. No application is runnable yet. See [milestones](docs/PLAN.md), [acceptance tests](docs/VALIDATION.md) and [current progress](PROGRESS.md).

The planned development environment uses Node.js 24, TypeScript, React, Vite and Lean 4. The first application milestone will document reproducible setup and test commands. Local examples should work without external credentials. Live catalog reads require a server-side Whop key. Sandbox credentials must be separate.

## Following development

Completed features go to [develop](https://github.com/HankkLin/reasoner/tree/develop). Validated milestones go to [main](https://github.com/HankkLin/reasoner/tree/main) and receive [version tags](https://github.com/HankkLin/reasoner/tags). The initial documentation tag is m00.
