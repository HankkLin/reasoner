# Acceptance and promotion checks

At every feature checkpoint test changed behavior. For milestone promotion run all applicable type checks, unit tests, integration tests, production build, health checks and browser smoke tests. Review staged content and browser bundles for secrets. Recompile Lean on formal model changes. Record unavailable checks as outstanding.

## Automated scenarios

### Continuous acceptance checks

M1 must add a single documented command, `npm run verify -- --through m01`, extending through `m15`. It must run all required checks up to the requested milestone, fail on missing suites, unexpected skips or failures, and report individual outcomes. Reject unknown targets. Test that a deliberately failing assertion causes a nonzero exit, then restore it. Use isolated local test ports and synthetic accounts. Keep screenshots, traces and raw logs private. Never reset the user's preview to run tests.

Chrome is the default. To run the same browser tests in another browser, set `BROWSER_CHANNEL` to `msedge`, `firefox` or `webkit` in the test process. Use the Playwright binaries from the isolated project environment for Firefox and WebKit. M1 reports the engine and version and checks the requested engine. Use a separate run per channel. For example, in the project’s PowerShell environment, run `$env:BROWSER_CHANNEL="firefox"` followed by `npm test -- --silent=false tests/m01.test.ts tests/dialogs.test.ts`. Use `Remove-Item Env:BROWSER_CHANNEL` to return to the default. A Windows WebKit run measures the Playwright build on Windows and does not establish Safari device support.

Each row adds to the preceding checks. Record the tested commit, command, counts, observed result and remaining limitations in PROGRESS.md. Separate manual visual inspection by the agent, optional participant feedback, and live service coverage from automated results.

| Gate | Agent-run test and required observation |
| --- | --- |
| m01 | Launch two independent frontend/API pairs. Confirm matching version IDs, stop the test development pair and verify stable still responds. |
| m02 | Navigate by keyboard, edit and reset a scenario, save local feedback and verify its revision. Switch one test tab to a new build while another stays pinned, then roll back. |
| m03 | Clean-build Lean, check the two theorems and executable against the cases below. In an isolated copy, show the wrong revocation implementation fails the shared-access property. |
| m04 | Discover and replay a failing history. Change IDs and benefits and rediscover it. Remove overlap and confirm the false alarm disappears. Compare small histories with an independent evaluator. |
| m05 | Step forward and backward in the browser. Renewal cancellation leaves access intact. Expiry removes only exclusive grants after repair. Undo restores the original failure. |
| m06 | Run the language suite below. Confirm a paraphrase, edit one material clause and verify stale results disappear. Ambiguity must block verification. |
| m07 | Verify a live public product response and render returned fields. Exercise offline, paginated, unauthorized and delayed responses with fixtures. Assert no production writes or cross-environment keys. Report outages as outstanding live checks. |
| m08 | Time the complete typed-input, confirmation, failure, repair and proof journey in a fresh browser. Finish within 90 seconds. Disable Lean and confirm Verified disappears. |
| m09 | Reproduce a missed May 2027 deadline with a fall 2027 prerequisite and spring-only successor. Expect spring 2028, then spring 2027 when the prerequisite is already complete. Verify generated cases against brute force. |
| m10 | For every gallery entry, test the original conflict, a resolving edit and a different unseen input. Assert the calculated facts and reverse the edit. Reject hardcoded examples. |
| m11 | Inspect screenshots at all four viewport sizes below and review the timeline in motion. Check keyboard focus, reduced motion, overflow, legibility and the evidence tied to each step. |
| m12 | Run the cumulative suite from a fresh state. Try unfamiliar inputs without preset buttons. Log defects, add regression tests, repair and rerun. Never fabricate participant feedback. |
| m13 | Run ten consecutive full browser journeys including offline and recovery cases. Count console errors, failed assertions and timings. Restart the streak after a failure. |
| m14 | Rebuild from a clean copy of the candidate with locked dependencies. Repeat regression, proof, preview rollback and offline demo checks. Verify the release script, published commit, tag and stable preview revision before declaring completion. |
| m15 | Include every earlier suite and every tracked test file. Exercise a two-page PDF with a question on a short screen, select the relevant terms, check omitted text stays local and compare the original and repaired outcomes after resizing. Run with a local proof and again in the standalone file with networking disabled. Reproduce the server and standalone builds, then check the published m15 revision and the previous pinned preview. |
| m16 | Check signed implications, exception polarity, omitted choices and scope in Lean. Reject invalid indices, inconsistent assumptions, unsupported instructions and ambiguous labels before the executable. Run with school, privacy and commerce inputs. |
| m17 | Find minimal conflicts, prove coverage and necessity of the answer, show both outcomes when a premise is missing and reject an inconsistent background. Audit the compiled checker and compare generated inputs to an independent evaluator. |
| m18 | Verify ordinary reading and recovery for ambiguous layout, omitted pages, unreadable PDFs and long documents. Keep filenames local. |
| m19 | Simulate successful and failed translations, reject invented quotes and unsafe inputs, check credentials stay local to the backend and report authorized live evaluations separately. |
| m20 | In a real browser, enter a question and scan a different document, confirm the model, edit and invalidate stale answers. |
| m21 | Check that a user stays registered only with supporting rules, test an exception and a separate grant, and distinguish before and after. |
| m22 | Step forward and backward, inspect source and downloadable Lean, modify the policy, recheck and undo on large and small screens. |
| m23 | Compare 10,000 generated policies and score translation separately on 30 held-out documents in five domains. Keep unrun live comparisons explicit. |
| m24 | Run the complete release checks from an isolated copy, preserve the old preview, exercise rollback and verify the final published revision. |

Keep live network checks separate from deterministic tests. Retain evidence of a successful public read for the same adapter version and recheck on adapter changes. A simulated response cannot establish live access. At M14 and M15 run local checks first, then promote and verify the remote and preview as post-publication checks.

- Memberships — Lifetime alone, Pro alone, both together, renewal disabled, either purchase removed, both removed, duplicate event, unrelated membership and unknown state. Compare small exhaustive histories with an independent reference implementation.
- Lean — Clean build, both theorems, inspect dependencies with #print axioms, reject unfinished proofs and custom axioms. Confirm a faulty policy fails the property. Compare executable results to reference cases. Exercise timeout and version mismatch.
- Language — At least 30 cases covering paraphrases, negation, dates, quantities and ambiguity. Target 90% supported extraction. Block unresolved material clauses and invalidate stale results.
- Whop — Pagination, missing fields, credential failure, rate limits, timeout, cancellation at period end, one-time purchases, environment isolation and offline recovery.
- Graduation — Completed requirements, prerequisite chains, cycles, unavailable terms, capacity, impossible deadline, missing information and corrected prerequisites. Compare small instances with brute force.
- Browser — Use Playwright for membership confirmation and repair, mapping changes, graduation, all gallery examples, offline mode, feedback and preview pinning across an update. Review 1440×900, 1366×768, 1280×720 and mobile layouts.

## Bounded comparisons

The command `npm test -- tests/bounds.test.ts` runs two offline comparisons. The cumulative M14 and M15 checks include them in both the working copy and the isolated snapshot. The cases are exhaustive within the stated limits.

- **Memberships** use one lifetime purchase, two subscriptions and three benefits. Each purchase grants one of seven nonempty subsets. Merge the three lifecycles in all 560 orders that preserve each purchase’s event order. Run each order once with single delivery and once with every message duplicated, under both policies. Compare all 9,219,840 frames of 768,320 histories to intervals computed from the first delivery of each event. The comparison covers active purchases, renewal state, grants, removals and missing benefits.
- **Graduation** uses three courses, two terms, all six possible directed prerequisite links between distinct courses, all completion combinations, and five availability states per course including missing data. Try both deadlines and every allowed capacity from zero to eight. Check the verdict, earliest finish and returned schedule against complete assignments in 1,152,000 cases.

These comparisons check implementation behavior on synthetic inputs. The Lean theorems have their own checks and assumptions. Neither comparison evaluates an English interpretation or a live customer account.

## Release checks

Target local analysis under 500 ms, Lean evaluation under two seconds and recovery from external failure within five seconds. Complete ten consecutive rehearsals without critical errors, broken interactions or production writes.

Optional human validation uses one creator, two students and one technical reviewer when available. Do not contact participants without authorization or wait for responses to continue engineering. Record whether at least three understand the premise within 15 seconds and repair the sample failure within 90 seconds. Ask both students to explain the graduation blocker and the creator for one real example. Record observed outcomes only, without identifying information.

The flagship replay must preserve independently purchased courses and remove Pro-only benefits. Show the proof boundary, switch to graduation and explain the proposed creator subscription. Keep a verified offline build for the final rehearsal.
