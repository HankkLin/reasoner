# Progress

| Checkpoint | Status | Evidence |
| --- | --- | --- |
| M0 | Documentation baseline | README, roadmap, validation checklist and release workflow |
| M0.5 | Toolchain verified | Lean 4.36.0 and Lake compiled a temporary axiom-free example and executable. Node invoked it. TypeScript, Vite React build, Playwright Chrome smoke and two repository environment tests passed. |
| M1 | Passed | Independent local previews, cumulative runner and browser smoke |
| M2 | Passed | Keyboard gallery, reset, local feedback and preview switching |
| M3–M14 | Pending | Build and challenge the Lean model |

## M1

Tested `8632fe3` with `npm run verify -- --through m01`. Three tests passed in two suites, including headless Chrome connecting to two ephemeral frontend/API pairs, checking revision identity, stopping both development listeners and refreshing stable. TypeScript, production build and bundle scan passed. Temporary assertion failure, skip, missing suite and invalid target each produced exit 1. The temporary cases were removed and the original tests restored.

No Lean product checks, live services or participant feedback yet. Next, test keyboard navigation, editing, feedback, update pinning and rollback.

## M2

Tested `536acbe` with `npm run verify -- --through m02`. All 5 tests passed across 3 suites. Chrome changed scenarios by keyboard, edited and reset the draft, opened evidence, restored focus on Escape, and saved a synthetic note with the serving revision. Two tabs retained separate builds and APIs over an explicit update and rollback. A transient Windows rename lock now retries before activation. Type checks, production build and bundle review passed.

Agent inspected the 1440×900 gallery and editor. These are editable examples only. No participant observations, live catalog or product proof yet. Next, prove and execute membership-specific revocation.

Use the latest published milestone tag to recover the stable revision. Inspect develop for subsequent feature checkpoints before resuming.
