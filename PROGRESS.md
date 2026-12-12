# Progress

| Checkpoint | Status | Evidence |
| --- | --- | --- |
| M0 | Documentation baseline | README, roadmap, validation checklist and release workflow |
| M0.5 | Toolchain verified | Lean 4.36.0 and Lake compiled a temporary axiom-free example and executable. Node invoked it. TypeScript, Vite React build, Playwright Chrome smoke and two repository environment tests passed. |
| M1–M14 | Planned | No application tests or proofs have run |

When implementation starts, begin M1 with independent development and stable environments and a cumulative verification command. Prove the command catches a failed assertion. Continue directly through M14 using the self-tests in docs/VALIDATION.md. The runner, product proofs and application integration tests have not been implemented. Keep all account configuration outside version control.

Use the latest published milestone tag to recover the stable revision. Inspect develop for subsequent feature checkpoints before resuming.
