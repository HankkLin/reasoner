# Progress

| Checkpoint | Status | Evidence |
| --- | --- | --- |
| M0 | Documentation baseline | README, roadmap, validation checklist and release workflow |
| M0.5 | Toolchain verified | Lean 4.36.0 and Lake compiled a temporary axiom-free example and executable. Node invoked it. TypeScript, Vite React build, Playwright Chrome smoke and two repository environment tests passed. |
| M1 | Passed | Independent local previews, cumulative runner and browser smoke |
| M2 | Passed | Keyboard gallery, reset, local feedback and preview switching |
| M3 | Passed | Lean proofs, matching binary and negative control |
| M4 | Passed | Bounded history search and reversible repairs |
| M5–M14 | Pending | Step through and reverse a membership replay in the browser |

## M1

Tested `8632fe3` with `npm run verify -- --through m01`. Three tests passed in two suites, including headless Chrome connecting to two ephemeral frontend/API pairs, checking revision identity, stopping both development listeners and refreshing stable. TypeScript, production build and bundle scan passed. Temporary assertion failure, skip, missing suite and invalid target each produced exit 1. The temporary cases were removed and the original tests restored.

No Lean product checks, live services or participant feedback yet. Next, test keyboard navigation, editing, feedback, update pinning and rollback.

## M2

Tested `536acbe` with `npm run verify -- --through m02`. All 5 tests passed across 3 suites. Chrome changed scenarios by keyboard, edited and reset the draft, opened evidence, restored focus on Escape, and saved a synthetic note with the serving revision. Two tabs retained separate builds and APIs over an explicit update and rollback. A transient Windows rename lock now retries before activation. Type checks, production build and bundle review passed.

Agent inspected the 1440×900 gallery and editor. These are editable examples only. No participant observations, live catalog or product proof yet. Next, prove and execute membership-specific revocation.

## M3

Tested `cdb49a5` with `npm run verify -- --through m03`. All 10 tests across 4 suites passed with TypeScript, production build, browser and bundle checks. Clean Lean 4.36.0 build proved `preservesSharedBenefit` and `revokeIdempotent`. The only dependencies reported by `#print axioms` were `propext`, `Classical.choice` and `Quot.sound`. In an isolated benefit-wide variant Lean proved the claimed remaining Lifetime grant false. The native JSON runner matched 9 reference cases and repeats, worst first call 79 ms, and rejected oversized, timed-out, missing, corrupt and version-mismatched inputs. Repeated Windows builds using the pinned shared runtime produced identical binaries after disabling timestamp insertion at link time.

Scope is membership-specific grant removal for one user. No billing integration, input interpretation or participant testing is implied. Next, discover a failure and replay both policies on the same events.

## M4

Tested `3865dab` with `npm run verify -- --through m04`. All 16 tests passed across 5 suites, including production build, bundle scan, clean Lean checks and browser smoke. The independent reference matched 7,810 prefixes up to five events across both policies. Different IDs including Unicode, disjoint grants, duplicates, missing facts, either or both products removed, eight-product inputs and a deliberately exhausted search passed. An unknown event had been treated as removal. A regression now requires rejection.

Manual synthetic check with Archive and Guild found loss of Handbook in 11 search nodes, then retained Handbook and removed Forum under the checked policy. The search covers one expiring subscription and one independent purchase per witness. No live changes. Next, present the trace and its reversal in the browser.

Use the latest published milestone tag to recover the stable revision. Inspect develop for subsequent feature checkpoints before resuming.
