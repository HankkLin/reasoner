# Progress

| Checkpoint | Status | Evidence |
| --- | --- | --- |
| M0 | Documentation baseline | README, roadmap, validation checklist and release workflow |
| M0.5 | Toolchain verified | Lean 4.36.0 and Lake compiled a temporary axiom-free example and executable. Node invoked it. TypeScript, Vite React build, Playwright Chrome smoke and two repository environment tests passed. |
| M1 | Passed | Independent local previews, cumulative runner and browser smoke |
| M2 | Passed | Keyboard gallery, reset, local feedback and preview switching |
| M3 | Passed | Lean proofs, matching binary and negative control |
| M4 | Passed | Bounded history search and reversible repairs |
| M5 | Passed | Interactive replay, grant evidence, repair and undo |
| M6 | Passed | Offline parsing, editable interpretations and stale-result invalidation |
| M7 | Passed | Read-only Whop metadata and offline recovery |
| M8 | Passed | Timed creator journey with and without proof |
| M9 | Passed | Editable six-term plan and independent schedule validation |
| M10 | Passed | Interactive local cases and independent changed inputs across the gallery |
| M11 | Passed | Responsive gallery, guided input, keyboard replay and motion audit |
| M12 | Passed | Independent input review, defect fixes and 5,000 generated gallery comparisons |
| M13 | Passed | Ten consecutive full rehearsals including catalog recovery |
| M14 | Passed | Two matching release builds, repeated regression, offline pitch and setup checks |
| M15 | Technical checks passed | [Policy input, document review, repair and offline use](#m15--technical-release) across four browsers, with reproducible builds |
| M16–M21 | Integrated on develop | Document ingestion, automatic translation, local Lean reasoning, optional manual tools and plan changes |
| M22 | Working development preview | [Upload a document](http://127.0.0.1:4183/) and choose Analyze. A question is optional. A long file receives a partial reading. |
| M23 | Accuracy below target | [Independent panel D](#december-12--independent-panel-d) completed 42/50 and matched 17/50 reference labels on `d8af031`. The later written-number correction has regression tests and two new unscored PDF trials. |
| M24 | Release withheld | [Development preview checks](#m24--development-preview) leave main and the stable listener on M15. |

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

## M5

Tested `f2a0cda` with `npm run verify -- --through m05`. All 17 tests across 6 suites passed, including a clean Lean build and the full Chrome journey. The original feature commit failed development smoke because the proxy had intercepted the client module. The fix scopes proxying to `/api/` and adds failed-resource checks. A second regression stopped mobile events from reordering. Browser checks covered cancellation retaining access, forward and backward steps, loss, proof scope, repair, undo, reduced motion and controls in view at 1280×720.

Agent reviewed the timeline and sampled moving connectors in both directions at 1366×768 and 390×844. The current flow confirms the sample only. No participant feedback or private service reads. Next, support edited text and block unresolved clauses.

## M6

Tested `2b58685` with `npm run verify -- --through m06`. All 78 cumulative tests passed across 7 suites including clean proof, type, build and preview checks. Local grammar fixtures matched 30 membership paraphrases (including negation) and 8 numeric/date cases. All 20 intentionally unresolved inputs were blocked. Additional checks rejected bad types and unconfirmed or contradictory source text. Chrome confirmed a paraphrase, changed scope, invalidated previous results and blocked an ambiguous exception.

Agent reviewed the confirmation layout at 1280×720. The parser recognizes a scoped grammar and requires human confirmation. These are authored fixtures, not a model or general accuracy evaluation. No paid calls. Next, separate public, authorized catalog and sandbox reads and exercise offline recovery.

## M7

Tested `9d99f78` with `npm run verify -- --through m07`. All 89 tests across 8 suites passed, with clean Lean, browser and production checks. The 11 Whop tests covered separate synthetic credentials and hosts, pagination, missing fields, cancellation, one-time purchases, no writes, timeouts, unauthorized and rate-limited responses, recovery and browser-confirmed mapping changes.

Separate `npm run verify:public` on that clean revision returned HTTP 200 with API version `2026-12-09-3` at 2026-12-12 04:47 UTC. Chrome matched 4 products and 6 experience labels in 3.55 seconds. Adapter SHA-256 starts `84e41016eb09`, picker `72b59fbec986`. Aggregate evidence is local. Authenticated catalog and sandbox reads remain unverified because no credentials were configured. No participant feedback. Next, time a fresh creator journey and remove the binary in an isolated preview.

## M8

Tested `2076225` with `npm run verify -- --through m08`. All 91 checks across 9 suites passed. Fresh Chrome typed the proposal with 45 ms between characters, confirmed the interpretation, found the loss, repaired it and opened the proof in 5.185 seconds with zero console errors. Without the binary in a separate test copy the repair was Possible, the proof control disappeared, and the journey took 1.558 seconds with faster typing. The headline names what stays and ends. The 1280×720 check keeps primary actions in view.

Agent also inspected the 720p playback. No human timing or comprehension claim. Public evidence retained for unchanged Whop adapter and picker. Next, solve and independently check the missed May 2027 deadline and its correction.

## M9

Tested `7f54865` with `npm run verify -- --through m09`. All 97 checks across 10 suites passed. The earliest finish was Spring 2028 for a Fall 2027 prerequisite followed by a spring-only course. Marking the prerequisite complete made Spring 2027 feasible. Chrome exercised undo, target changes, missing availability, adding and removing Fieldwork, and schedule evidence. A separate brute-force search agreed on 2,000 generated schedules (847 on time, 263 late, 890 infeasible). Cycles, exhausted search, forged schedules, limited capacity and the eight-course boundary passed.

Agent inspected the planner and course dialog at 1280×720. Results cover the supplied courses and six terms only. They do not establish university eligibility. No participant feedback. Next, exercise all gallery examples with changed facts and undo.

## M10

Tested `7d32124` with `npm run verify -- --through m10`. All 109 checks across 11 suites passed, including production and Lean builds. Chrome changed and reversed inputs across seven examples. Local cases cover an inclusive graduation window, exact-cent division and a $66 cap, distinct placements with zero or surplus openings, discount rounding and the first disputed refund day. Type checking, bundle review and preview pinning passed. An early regression caught a validator that rejected zero slots. The corrected calculation reports every unplaced student.

Agent inspected placement, refund, eligibility and renewal screens at 1280×720 or 390×844. These are hypothetical local rules. Only the existing public Whop adapter has live evidence. No participant feedback. Next, audit focus, evidence, responsive layouts and individual frames of the timeline.

## M11

Tested `031c7c3` with `npm run verify -- --through m11`. All 120 checks in 12 suites passed. Four viewport tests covered 1440×900, 1366×768, 1280×720 and 390×844. A separate 360px test retained typed text through the input guide. Keyboard checks covered arrows, Home, End, repair, undo, evidence at every step and focus on dismissal. No violations in the selected automated axe-core checks after correcting the version label. All seven examples fit at 720p, and the mobile guide tap target was enlarged. The browser sampled 1,731 frames including reverse playback and reduced motion. Path endpoints matched the selected event and highlighted grants within a pixel.

Agent reviewed private screenshots at each required size and inspected moving and still traces. The axe-core development package is locked and installed in the isolated environment. These are automated and agent observations. No human accessibility or participant evaluation was performed. The public catalog source digests still match the M7 receipt. Next, try new typed scenarios and log and fix independent review findings.

## M12

Tested `5d0c514` with `npm run verify -- --through m12`. All 135 checks across 13 suites passed in a fresh build with isolated ports, profiles, storage and proof artifacts. See the [review log](docs/REVIEW.md) for reproductions and fixes. New tests found missed Unicode overlap, unresolved placeholders interpreted as plan names, lost mappings and drafts, and narrow-screen wrapping. Chrome now retains same-plan facts while requiring confirmation on edits and resets them when switching plans. The generated examples matched independent arithmetic and calendar checks, with 3,197 conflicts resolved by the suggested changes and 1,803 already valid.

Agent reviewed fresh typed Atlas and Beacon cases, 320px wrapping and the primary action at intermediate heights. No participant sessions were conducted. Authenticated reads remain unverified. Next, rehearse the full local demo ten times with measured recovery, console and assertion checks.

## M13

Tested `1496ff4` with `npm run verify -- --through m13`. All 136 checks across 14 suites passed, including ten consecutive fresh Chrome journeys at five viewport sizes. Each typed a proposal, encountered an upstream outage, recovered, confirmed mappings, replayed, repaired, inspected the proof and changed the graduation plan. Worst observed times were 13 ms for local analysis, 113 ms for a repair including Lean, 3,967 ms for outage recovery and 5,239 ms for a full automated journey. No console errors, failed assertions or upstream writes in this streak.

The harness rejected a skipped outage. An earlier run stopped at rehearsal five after a 698 ms analysis. The 500 ms limit stayed in place. A new targeted streak and the cumulative run both passed from zero. Outages and recovery were simulated at the upstream boundary. This is automated timing with fast typing. No participant claims or authenticated reads. Next, repeat the cumulative gates and offline script from a fresh snapshot and check the exact publication.

## M14

Tested `5eed7f5` with `npm run verify -- --through m14`. All 142 tests across 15 suites passed twice, first in the checkout and then in an independent Git archive with a locked offline npm install. The browser assets, server sources with normalized line endings, Lean executable and manifest matched across 14 files. Combined SHA-256 starts `1abd7e972a0e9551`. Both runs rebuilt Lean, checked the two theorems, switched and rolled back isolated previews, completed ten consecutive outage rehearsals, and followed the [written pitch](docs/DEMO.md) in Chrome with external requests blocked. The slowest local analysis was 14 ms, repair with Lean 116 ms and outage recovery 3975 ms across the two streaks.

Earlier candidates exposed an inherited production-only install, a first-load keyboard race and a test timeout that included deliberate keystroke delays. The longer rule is still timed end to end. Sampling each grant before the first frame also exposed brief misalignment under reduced motion. The fix positions both paths before paint and disables transitions for reduced motion. The automated check now exercises late observation, forward and reverse motion, five exact animation positions per visible path and keyboard navigation across the mobile breakpoint. The agent inspected desktop and phone playback and sampled 1,024 additional rapid key presses with no measured endpoint error in the final trial.

The separate public read on `d09da97` returned HTTP 200 at 06:04 UTC on December 12. Chrome matched four products and six experience labels. The two adapter files are unchanged. Authenticated services and participant sessions remain unverified. After promotion, run `npm run release:status` to verify the published hash, stable ports, proof and offline pitch. Keep post-release work on develop.

## M14 publication

The [release commit](https://github.com/HankkLin/reasoner/commit/11f205a42682ec96dd3a76274f16ec0f2af6acbb) passed `npm run release:check` before promotion. Both copies passed all 142 tests in 15 suites. The clean install, checkout and staged preview matched SHA-256 `ce6b70c569d9818c85384607884629bbd5a39b1841e94e5345ac0f074b1816f4`. The two streaks included 20 completed browser rehearsals, with a worst local analysis of 36 ms, repair with proof of 541 ms and recovery of 4,012 ms. No console errors, failed assertions or upstream writes were recorded.

Main fast-forwarded to `11f205a`. Remote main, develop and m14 matched at publication. Every tag from m01 through m14 matched its local hash and belonged to the release history. After activation, `npm run release:status` confirmed the remote release, stable frontend and API, matching Lean operation, and a fresh offline pitch with no external browser requests or errors. M13 remains available for rollback.

The release is local. No public deployment, submission, paid calls, authenticated service reads or human study took place. Next, keep the verified default pinned while adding optional input and comparison tools on develop.

## After m14 · policy review and local rehearsal

The default stays pinned to m14. The following additional work was pushed to develop without moving milestone tags. Counts are from targeted runs and overlap. A fresh cumulative run is still required for the enhanced preview.

| Revision | Checks and results |
| --- | --- |
| `02d220a` and `8824fd3` | 110 language and mapping checks, then 48 catalog and UI checks. Two explicit grant lists, long input, ambiguity and selection contrast on hover. |
| `a52e006` and `ab83e66` | 124 related checks for optional policy selection, then 43 for benefit focus and layouts. Real local files exercised the shared benefit, exclusive benefit and unsupported exception on a separately pinned preview. |
| `7ce20a2` | 123 checks including altered event histories, missing evidence and mismatched policies. A bad response can no longer replace the prior replay. |
| `81d1181` | Six comparison checks plus 21 related checks. Original and repaired outcomes, local redacted download, missing proof, failure and undo on screens down to 320 px wide. |
| `fcf0e71` | 38 checks including 3,060 generated cases compared with a separate set calculation, altered results and up to 128 sets for one expiry. Screens inspected on desktop and phone. |
| `34f4c5d` | 104 checks across six suites. Clause meanings, default assumptions, overrides and stale text. |
| `f9d63a7` | 18 checks. Delayed saves, failed receipts, overlong drafts, keyboard navigation and showing the correct build on phones. |
| `9610cbb` | 10 checks in five suites. Local preview health, matching Lean operation, stalled and malformed replies, retry, restored keyboard focus, update pinning and rollback. |

Each change used tests against an isolated production build or local unit cases. Separate browser runs covered Firefox at 1280×720 and 390×844 through `fcf0e71` including the policy, comparison, additional purchases and all seven examples. Edge smoke checks also passed. WebKit could not run under the local OS library policy. No OS protections were changed. Authenticated catalog and sandbox reads still lack configuration, and there is no participant feedback. No public deployment, account changes, paid model calls or submission.

Next, check the optional written question against the named plan and confirmed benefits, then repeat the clean build, offline demo, release and browser checks on the final enhanced candidate.

## After m14 · focused questions and schedules

The policy example accepts one optional written question on the same plan, such as “Will Workshop stay when Gold expires?” The benefit can be changed during review. That choice is shown as an override and does not narrow the full verdict. The document and sample inputs were checked in Chrome with external requests blocked. The five-line rule kept its confirmation action in view across seven desktop sizes. Unclear wording, new conditions and different plans were blocked.

- `5bd57e9` passed 148 targeted checks across seven suites. Its separate local preview served the two sample policies and written question with the expected restoration, expiry and clarification. M14 remained the default.
- `fb5e279` passed 38 checks. Course names preserve overlong input for correction. Unicode duplicates and hidden characters are rejected. Unbroken labels no longer push Edit off a narrow screen.
- `855f5fb` passed 135 checks across ten suites. Browser checks catch mismatched schedules, witness data, proposed repairs, source meanings and questions. Retry retains the current inputs and restores keyboard focus. The browser uses the schema library’s jitless mode. A strict script policy test confirmed no code generation violation. The browser and server share the algorithms. Independent oracle tests are separate.
- `b393a25` passed 35 checks for the planner, schedule comparisons and related UI. Comparing prior credits or higher loads changes one assumption at a time. A separate brute force search agreed with 1,233 comparisons across 450 generated inputs. The longest list has 15 options. Applying a change remains local and reversible.

Local pitch materials use synthetic data. A Chrome playback of the 177.88-second m14 recording reported 4,447 frames and zero drops. Playback and the silent three-minute timer reached all 32 narration cues and all seven chapters. The separate caption files match the script. The rehearsal controls, transcript and input examples were checked at four screen sizes in Chrome and again after extracting the offline kit in Edge. No participant results or live authenticated service checks are implied.

Next, repeat both cumulative regression passes, validate the local pitch files and exercise input and recovery in additional browsers. Keep the published preview unchanged.

## After m14 · sentence review and tab drafts

On develop `4023aa1`, `npm run release:check` passed all 249 checks in 27 suites twice, including the clean offline dependency install. All 19 build artifacts matched (digest `c432f11227ef72f7d9f176f000dfba9bf508ff0370826b8eeeea12bd7d1a04a8`). Across both ten-run streaks, local analysis peaked at 15 ms, repair including Lean at 110 ms and simulated outage recovery at 3,994 ms. The two full typed journeys took 8.72 and 8.58 seconds with scripted input. Chrome verified the separate pinned build, three policy samples and offline pitch on the running preview. Firefox checked 95 conditions at each of two sizes on the matching application source. The stable default and m14 tag stayed on `11f205a`.

- `63f44f8` passed 146 checks in six suites. The reader accepts a constrained sentence in all six secondary examples. It now rejects quantities beyond the calculators’ limits, including 501 placements and 366 refund days. Negation, conflicting clauses and extra questions cannot be silently discarded.
- `0c2f49a` passed 84 checks in eight suites. Review displays changed and unchanged values. A separate test round-tripped 1,200 sets of facts. Browser checks exercised confirmation, cancellation, late responses, undo and recovery. Manual inspection caught a partially hidden title at 320 pixels. After the fix the longest review showed the title and buttons at 320 by 640. Firefox exercised all six new dialogs and the membership pitch at two sizes, 143 checks per size with no console errors or outside requests.
- `c75c0aa` passed 115 checks in ten suites, including the draft and 50-entry undo cases. Mobile inspection showed three edited examples marked in the gallery. Changing the source lists clears old mappings. A second tab in the same browser context and a reload started fresh. The one-page local pitch card was rendered and checked against all seven chapter times.

Next, check text-based PDF input and repeat cumulative verification on the final source. Leave the stable m14 preview on the published revision. Human testing and live authenticated reads remain unverified.

## After m14 · local PDF review and document search

- `8bad4f5` passed 59 checks across six suites. The text PDF reader loads locally only when requested. A two-page sample and a separate one-page handbook reached confirmation, failure and verified repair. No file bytes, filenames or omitted paragraphs reached the checker. Delaying the worker while closing the dialog or pasting new text did not replace the later input. Manual trials with locked, image-only, rotated and overly long PDFs stopped at extraction and a later valid file succeeded. Checked both development and production builds. Firefox passed 160 checks at 1280 by 720 and 390 by 844, including the local PDF, with outside requests blocked. No OS settings were changed.
- `a8fd64f` passed 76 checks across five suites. Search jumped forward and backward through 200 paragraphs without filtering them or changing the selection. A numbered exception heading immediately after a selected rule and its following condition both required review. Keyboard and narrow-screen checks included 320 pixels. Search cues cannot establish that all relevant text was selected.

PDF.js is pinned at 6.5.438. The application loads it separately from the initial page. The build includes dependency notices. The same locked dependencies are installed inside the isolated workspace. Next, repeat both cumulative gates and compare artifacts, then recheck the pinned preview and the separate m14 release. No authenticated or human testing has been added.

## After m14 · guided rule entry, question wording and keyboard review

- On `846f21e`, `npm run release:check` passed 287 checks across 32 suites in the checkout and again after a separate offline install from the Git archive. Matched 22 files in both builds and the staged preview, digest `bc01551aba02b01cf15a24a0fe08353dc51bce0c7197b30b8b8bbde87ad39dca`. The two ten-run rehearsals reached 15 ms for local analysis, 109 ms for the proof step and 3,981 ms for recovery at most. Both offline runs finished without outside requests or browser errors.
- A separate local stress run against that build used seed 2843071 and 10,000 synthetic catalogs. Of these 7,888 shared at least one benefit with the expiring plan and 2,112 did not. A separate calculation agreed on all 20,000 histories, including repeated expiry. The native executable agreed on 672 additional inputs. These checks exercise the implementation. The two Lean theorems cover the modeled removal operation only.
- `0b7a76d` passed 161 checks across nine suites. Initially 18 of 55 conditions could be read as part of a name in a written list or question. All 330 tested placements now stop for clarification. Search can highlight the source spelling even when a ligature changes character offsets.
- `dfdc5a8` passed 177 checks across 11 suites. Fourteen plan names were checked against 30 rule forms. Checked desktop and phone replay manually, including a different plan in the question and a 64-character plan name at 320 pixels. The expiry choices now stay legible.
- `080ff60` passed 95 checks across 11 suites and a separate test of all 55 conditions. Manual benefit lists flag possible conditions before replay, including when trying extra purchases. Editing a list clears the acknowledgement. Recognizing common wording cannot establish the completeness or intent of a real policy.
- `76c4ab5` passed 187 checks across 12 suites, including 480 generated drafts. **What can I enter?** offers a local form that previews the exact proposed text. Undo restored the source lines, previous edits and selected benefit. All five lines of a short example fit at 1280 by 720. At 1280 by 720 and 390 by 844 Firefox passed 198 checks each with outside requests blocked. The text, PDF and question samples reached the expected decisions and the exception stopped at review.
- `4eb446f` passed 77 checks across 11 suites. A keyboard walk through seven dialogs at 320 by 568 and 844 by 390 found 13 focus positions obscured by sticky titles. The same 236 forward and reverse focus moves were clear after the change. Catalog data for this browser audit was synthetic.
- `2931773` passed 166 checks across 11 suites. A question such as “Will I keep access to Workshop when Gold expires?” now selects Workshop. Fourteen variants, three expiry phrasings and both sentence orders had the same interpretation. An ambiguous pair of labels needs clarification. Focusing on Chat did not hide a loss of Workshop.
- `985420d` passed 127 checks across 12 suites. Restoring written lists cleared manual edits and the associated import metadata. Undo brought both back. The selected question and expiry action stayed intact. The confirmed replay sent only the restored purchases.

Next, run `npm run release:check` on this clean develop checkpoint and compare the staged artifacts. Recheck the offline pitch, live public read, browser journeys and remote m14 status. The m14 preview stays on the published milestone. Live authenticated reads, real customer data and participant testing are outside these results.

## After m14 · omitted conditions and bounded comparisons

- On `990f1c8`, `npm run release:check` passed 316 checks across 37 suites twice, including the separate offline install. All 25 release files matched the staged copy, digest `d880394d90f128037969f32b7d2be8ac42128df7374c2b7e6a0f93f7b6478cb3`. Over two ten-run streaks the maxima were 17 ms for analysis, 124 ms for repair with Lean and 3,969 ms for recovery. The typed journeys took 8.91 and 8.40 seconds with automated input. Both offline checks completed without outside requests or errors. A separate public GET at 08:19 UTC on December 12 returned HTTP 200. Chrome matched four products and four experience labels.
- For that build a separate calculation agreed over 10,000 generated catalogs and 20,000 histories. The native Lean program agreed on 672 cases including repeated removal. Chrome and Edge checked the local presentation at four sizes. Both browsers also used the extracted examples, including an actual PDF and an unsupported exception. Edge played all 4,447 frames of the m14 recording. Chrome played all 1,448 frames of the new input walkthrough. Both reported zero dropped frames. The videos use synthetic data and offline narration.
- The new checks initially failed on an unselected condition separated from a rule by an unrelated paragraph. `58000fc` passed 95 checks in nine suites after adding **Review line**. The reader can jump to a possible condition in a short or long policy without selecting it. Tested phone and desktop focus, a repeated jump deep into a long paragraph and the requirement to acknowledge selection changes. At 390 by 844 and 412 by 915 the action now fits before and after jumping. At 320 by 568 and in landscape the dialog scrolls.
- `1ec0f36` passed 21 checks in five suites. The release suite now includes independent comparisons across 768,320 histories and 1,152,000 course plans. Both negative controls failed as intended in isolated copies. One applied broad removal to an unrelated subscription, the other rejected graduation exactly on the deadline. See the [bounds](docs/VALIDATION.md#bounded-comparisons).

Next, repeat the cumulative gates on the reviewed changes, check the staged and published previews, and recheck the private pitch kit against the new input tools. M14 remains the default. Human testing and live authenticated access remain unverified.

## After m14 · verified policy preview and pitch rehearsal

Tested [38e3ead](https://github.com/HankkLin/reasoner/commit/38e3ead4c1b3e1ab3de36f7729004d89b5954daa) on December 12. The default preview still serves m14. Use the [policy preview](http://127.0.0.1:4173/v/38e3ead4c1b3e1ab3de36f7729004d89b5954daa/) for **What can I enter?**, **Use a document** and optional questions.

- `npm run release:check` passed 322 tests in 38 suites in both the working tree and the clean offline install. The staged copy matched all 25 files with digest `48176a345c7f8bcbe918f0ee7a1dfb8943a57672559c981eb61fabfebf4d8dd8`. A separate `npm test` run with `BROWSER_CHANNEL=msedge` passed all 322 with no skips. All three ten-run streaks finished. Maxima were 15 ms for analysis, 147 ms for repair with Lean and 3,968 ms for recovery. Automated typing through proof took 8.18 to 8.41 seconds.
- Both [bounded comparisons](docs/VALIDATION.md#bounded-comparisons) passed. A separate reference calculation matched 10,000 generated catalogs and 20,000 histories with seed 2843071. The native Lean executable matched 672 cases. A live `npm run verify:public` read at 08:39 UTC returned HTTP 200 and Chrome matched four products and four experience labels.
- Firefox passed 218 targeted checks at each of 1280×720 and 390×844, plus 40 file imports covering five line separators. Automation that assigned a multiline field failed to update its draft in Firefox. Native keyboard events and real file selection succeeded. WebKit, participant comprehension and authenticated service reads remain unverified. Sandbox and authenticated responses were simulated.
- Chrome and Edge opened the extracted rehearsal kit, followed the practice links and ran both demos from fresh tabs. The app returned the expected results for 18 cases and nine variations at 1280×720 and 320×568 in Chrome and 390×844 in Edge. Both browsers checked the example PDF and the refund exception. The 178-second recording and the 58-second walkthrough played to the end without dropped frames in Edge and Chrome respectively. Both use local synthetic examples and narration.
- A launch in an isolated copy exposed a Windows output pipe that stayed open after startup. The local launcher now returns on cold and warm runs, verifies both proofs and preserves the stable server if the policy build is missing. All 14 remote milestone tags matched. `npm run release:status` and both pinned offline demonstrations passed without external browser requests or errors. No local feedback was pending.

For a live rehearsal, open **What can I enter?**, choose **Workshop** under the optional question, then review the rule and replay expiry. Show why Workshop survives the repair while Office hours ends. The guarantee covers revoking one membership with accurate grants and an accurate event. The reader remains responsible for selecting all relevant conditions and confirming the interpretation.

## After m14 · payment conditions and document search

- In the earlier preview, “Workshop once payment clears” became a different benefit from “Workshop”. The replay incorrectly reported Possible. Four tests reproduced the gaps before [3deac1d](https://github.com/HankkLin/reasoner/commit/3deac1da119fb3cd2a7ff0a13c958da69c4feb84). The new checks cover 19 payment or timing phrases, adjacent time limits, the guided form and manual names. All 176 tests in 11 targeted suites passed. In Chrome, payment-dependent access stopped for review and the unconditional version still reached conflict, repair and proof.
- Four more checks reproduced the first-match limitation. [886e167](https://github.com/HankkLin/reasoner/commit/886e16782dd59433b6e17ceca18ca67e7cbaa31e) finds each occurrence, including several conditions on one line. Chrome passed 42 tests in five suites and Edge passed 23 in two. Both reached the first and last of 65,536 literal matches, 7,200 occurrences in mixed-width text and 9,000 across 200 paragraphs. No requests carried source text during these searches. An independent Firefox check initially expected three paragraphs for “Gold”. The sample PDF has four occurrences. Firefox then found both exact positions in the expiry sentence, passed 236 targeted checks per viewport and imported all 40 files using real file selection. Use native typing to exercise Firefox drafts.
- At `886e167`, `npm run release:check` passed 331 tests in 38 suites twice, including a clean offline install. The staged build matched the tested files with digest `b345499c91bad73615af63ec085a9106e71e037b9c782a8125ada622656802ef`. Both ten-run streaks passed. Maximum analysis took 14 ms, repair with Lean 132 ms and recovery 4,001 ms. Automated typing through proof took 8.47 and 8.22 seconds. Neither offline demo made external requests. At 08:58 UTC, `npm run verify:public` returned HTTP 200 and Chrome matched four products and four experience labels.

Next, let someone start with a question and fill in the missing rule without guessing what the plan grants. Retain the original question for review. Leave m14 as the stable default. Condition highlights are reminders and may miss relevant language.

## After m14 · start with a question

Tested [8003df9](https://github.com/HankkLin/reasoner/commit/8003df91d7dd5e6ac6d7e20cfaec05762cac6073) on December 12, 2026. M14 remains the default preview.

- Six checks reproduced the missing path from a single membership question to a complete rule. Enter “Will I lose access to Workshop when Gold expires?” and choose **Review rule → Add missing details**. The form starts with no action or purchase lists. It keeps the original question, allows undo and requires a review before replay. The regression suite includes 1,890 combinations with both expiry actions, or 3,780 drafts. A question by itself does not authorize a verdict.
- `npm run release:check` passed 338 tests in 38 suites twice, including the clean offline install. The staged files matched the two builds with digest `063c6e19d522e1b25b1359ee2a92a7343f9903409f397e991f032d26140b1902`. The same 338 tests passed in Edge. All three ten-run streaks passed. Maximum analysis took 24 ms, repair including Lean 224 ms and recovery 3,973 ms. Automated typing through proof took 8.09 to 9.59 seconds. All three offline runs completed without external requests or errors.
- The additional comparison covered 20,000 histories from 10,000 synthetic catalogs and 672 executable checks. At 09:14 UTC the read-only public catalog returned HTTP 200. Chrome matched four products and four experience labels. Authenticated and sandbox reads still have fixture coverage only.
- Chrome and Edge completed the question flow at five viewport sizes each. Firefox passed 260 checks at each of two sizes, then 40 file imports. A trial assertion placed the question at the end of the draft. The app preserves it on the first line. Checking the full draft with native keyboard selection passed. WebKit and participant feedback remain unverified.
- In the extracted local kit, all 18 cases and nine variations matched the app in four browser and screen-size combinations. Both browsers followed the links from practice to the policy example, the standalone question and the stable demo. The short walkthrough played all 1,448 frames in Chrome. Edge played the 178-second pitch with one dropped frame out of 4,447 during concurrent testing. All seven chapters and 32 cues ran in both playback and rehearsal. The cold and warm launcher tests, missing policy fallback, pinned proofs and `npm run release:status` passed.

Next, stop “Workshop requires payment” from looking like a separate benefit. A follow-up Chrome trial returned Possible with that label, missing the condition. Also accept the question in the pitch and the app headline, while rejecting extra conditions and ambiguous labels. These findings affect the scope of the parser and are outside the two Lean properties.

## After m14 · creator questions and spelling review

Tested [9f83fb7](https://github.com/HankkLin/reasoner/commit/9f83fb7a70db72325e375892e0bebe3e4e5e3868) on December 12, 2026. Open the [policy preview](http://127.0.0.1:4173/v/9f83fb7a70db72325e375892e0bebe3e4e5e3868/) and enter “When Pro ends, what do they get to keep?” Choose **Review rule → Add missing details**. The rule and both lists still need confirmation.

- [164f2f7](https://github.com/HankkLin/reasoner/commit/164f2f7be9646920aa315fe5d06b7882de0a48a3) stopped “Workshop requires payment” from looking like a separate benefit. Previously the example returned Possible. Coverage includes 16 requirement phrases and eight ordinary labels. Targeted runs passed 199 tests in Chrome and 27 in Edge.
- [d7d67f1](https://github.com/HankkLin/reasoner/commit/d7d67f1a534e55984fcc8ede7fdea1f8ac473c71) accepts the opening pitch question, the headline and questions about a student before or after the expiry event. Five tests reproduced the earlier gap. Targeted runs passed 212 tests in Chrome and 134 in Edge. A separate comparison on the tested build produced 12,960 complete drafts from 6,480 questions and required clarification for 32,400 unsupported cases and 3,888 ambiguous pairs.
- The tested build calls out “Workhosp” beside “Workshop”. This previously hid the overlap and returned Possible. The spelling check highlights differences and asks the reader to correct or distinguish the names. It never merges them. Targeted runs passed 219 tests in Chrome and 34 in Edge. All seven spelling tests also passed with the bounded comparison of 104,976 name pairs. Chrome and Edge exercised 384 comparisons with 64-character labels on 320 and 1280 pixel screens. Correcting one label exposed conflicts in 64 of 128 purchase sets. The spelling and language checks are heuristics.
- `npm run release:check` passed 352 tests in 40 suites in the working tree and the clean offline install. All 26 files matched the staged preview with digest `683d99b924908aa6fa8153d898a80dec310e2072f7171a950b587efb96d51b2e`. Edge passed the same 352 tests. All three ten-run streaks passed. Maximum analysis took 30 ms, repair with Lean 247 ms and recovery 4,068 ms. Automated typing through proof took 8.73 to 8.92 seconds.
- Both [bounded comparisons](docs/VALIDATION.md#bounded-comparisons) passed. Additional comparisons matched 20,000 histories from 10,000 catalogs and 672 executions of the Lean program. The two proof properties assume accurate grants and an accurate revocation event for one user. They do not establish the meaning of the original text. At 09:36 UTC, `npm run verify:public` returned HTTP 200 and Chrome matched four products and 12 experience labels. Authenticated and sandbox coverage still uses fixtures.
- Firefox passed 295 targeted checks per viewport and 40 file imports. WebKit and participant comprehension remain unverified. Chrome and Edge each exercised the extracted kit on desktop and narrow screens, including all 18 practice cases and nine variations. The new 48-second question walkthrough and the 58-second policy walkthrough played in Chrome. Edge played the 178-second pitch and ran the three-minute rehearsal. Both reached all 32 cues and seven chapters. No frames dropped in these runs. The recordings use synthetic narration and examples.
- The isolated cold and warm launcher checks, fallback when the policy build was missing, all 14 remote milestones, both pinned proofs, offline demos and `npm run release:status` passed. No feedback was pending. M14 remains the default preview.

Next, keep a standalone question when choosing paragraphs from a document. In a Chrome trial the editor replaced the question with the selected rule. The replay lost its focus on Workshop. Check the combined length, mismatched plans, exception handling, source references, undo and what reaches the local checker.

## After m14 · questions with documents and follow-up checks

Tested [77e6ff9](https://github.com/HankkLin/reasoner/commit/77e6ff9745bbd85ac097e8127e34ff6de238a174) on develop. M14 remains the default preview.

- At `45bad26`, a standalone question can accompany selected policy paragraphs. Previously the picker replaced the question. Four failing cases covered the combined text, length limit, unsupported conditions and different plans. Two more caught a clipped action. Chrome passed 239 targeted tests and Edge 90. Source references stay with the selected text. The question and selection together may use up to 1,200 characters.
- At `75aba1b`, four tests caught a replay using sample benefits when a document or a question with a rule supplied none. Both lists now start empty. This path requires the user to enter or import the benefits and confirm them. A short rule alone still has labeled demo benefits. Chrome passed 222 targeted tests and Edge 52.
- At `9e40641`, five failing cases drove the Follow control. Switching from Office hours to Workshop at expiry shows how one outcome can be expected while another breaks a promise. This changes the explanation without a new request, rule, history or verdict. Reset view restores the initial focus. Chrome passed 155 targeted tests and Edge 29.
- At `77e6ff9`, Choose paragraphs was cut off by 71 pixels on a 1280×720 screen and by 88 pixels at 390×844. The picker now shows the user's question once and keeps the PDF warning and action visible. Keyboard entry and return passed. Chrome passed 131 targeted tests and Edge 21. I reviewed the question, PDF, expiry and repair in both browsers across eight viewport sizes. Small phones and landscape views can still require vertical scrolling.
- `npm run release:check` passed 366 tests in 42 suites in the working tree and again with a clean offline install. All 26 files matched the staged build, digest `d419472f5069ca1736da060d36059f7ffd8e167935a114168693022f3a29406d`. Edge passed all 366 tests. Three ten-run streaks passed. Maximum analysis took 40 ms, repair including Lean 326 ms and recovery 3,982 ms. The automated typed journey through proof took 8.23 to 9.71 seconds.
- Both [bounded comparisons](docs/VALIDATION.md#bounded-comparisons) passed. A separate run matched 20,000 histories from 10,000 catalogs and 672 Lean executions. Offline wording checks recognized 6,480 questions, completed 12,960 drafts, rejected 32,400 unsupported variants and flagged 3,888 name collisions. This is bounded synthetic evidence. The proof applies to removal of one membership for one user assuming accurate grants and events.
- At 10:11 UTC, `npm run verify:public` received HTTP 200 and Chrome matched four products and 12 experience labels. Authenticated and sandbox reads remain fixture-only. Firefox passed 370 targeted checks at each of two viewport sizes and 40 file imports. WebKit and human comprehension remain unverified.
- The 23-file local kit includes a new 56-second recording of the combined question and PDF path. All 1,398 frames matched the expected caption. Chrome played the three short recordings, and Edge played the main pitch and ran the timer through all seven chapters and 32 cues. No dropped frames. Examples and narration are synthetic. The extracted kit passed 108 live practice trials across Chrome and Edge. Each browser exercised five repair paths at two widths. Local cold start, repeat launch, missing-build fallback, both offline demos, all milestone refs, both ports, proofs and `npm run release:status` passed. No local feedback was pending.

Next, clarify cancellation questions without treating cancellation as expiry. When exactly one written list is present, retain it and ask for the missing list. Keep additions separate from selected source text and leave confirmation disabled until a complete review.

## After m14 · cancellation questions and a missing purchase list

Tested [3400c9f](https://github.com/HankkLin/reasoner/commit/3400c9fd43c6de126338d0871d7a04b2c2c77148) on develop. M14 remains the default preview.

- At `ff8ad34`, two failing cases showed that a question about cancellation stopped without explaining the timing. Asterisk now distinguishes stopping renewal from ending the paid period. A policy that ends access immediately needs separate review. Chrome passed 175 targeted checks and Edge 115.
- At `3400c9f`, six failing cases covered a missing purchase list. The review keeps the one supplied, labels the addition separately from selected policy text and requires review of the full draft. Undo restores the original. An additional case at 360×800 caught a hidden action. I inspected the repair and the cancellation message at eight viewport sizes in each browser. Smaller screens can require scrolling. Chrome passed 258 targeted checks and Edge 164.
- `npm run release:check` passed all 375 tests in 43 suites twice, including the clean offline installation. All 26 staged files matched, digest `61cc294f3e734242dd32128cabfe452b890d0af67223d8c00ec1bc6155b1290c`. Edge passed all 375 tests. Across three ten-run streaks the maximum analysis took 28 ms, repair including Lean 429 ms and recovery 4,014 ms. The automated typed journey took 8.41 to 10.29 seconds.
- Both [bounded comparisons](docs/VALIDATION.md#bounded-comparisons) passed. The extra run compared 20,000 histories for 10,000 catalogs and 672 executions of Lean. Offline wording checks covered 1,404 valid additions, 15,444 invalid additions, 5,616 combinations with other problems, 4,212 length boundaries and 1,170 cancellation questions. These are synthetic tests. The proof assumes accurate grants and expiry events for one user.
- At 10:33 UTC the public Whop read returned HTTP 200. Chrome matched four products and 13 experience labels. Firefox passed 417 targeted checks at each of two sizes plus 40 file imports. Authenticated and sandbox reads used fixtures. WebKit and participant comprehension remain unverified.
- The extracted offline presentation passed 124 trials covering 20 practice cases and 11 variations in Chrome and Edge at two sizes each. The four narrated videos played without dropped frames. Both browsers exercised the seven chapters, 32 cues, timer, keyboard path, emulated touch and five repair paths. With proof available, Shift+Tab reaches View proof from Undo repair. The local launcher passed cold, warm and missing-build checks. Both offline demos, all milestone references, both ports, proofs and `npm run release:status` passed. No feedback was pending.

Next, stop exclusions and time limits such as “Workshop excludes weekends” from looking like separate benefits. In a follow-up review 15 of 36 examples could pass as names. Four new regression tests reproduced the problem. Recheck labels, documents, manual entries and proposals before using those clauses.

## After m14 · exclusions, highlighted conditions and section references

Tested [8d88d85](https://github.com/HankkLin/reasoner/commit/8d88d857f18eb27694bc334c9495f514230d0b03) on develop. M14 remains the default preview.

- At [728f1d3](https://github.com/HankkLin/reasoner/commit/728f1d3283fb9a592f1a42d5f0a96ea9401d9dc9), four failing tests covered a case where the parser could return Possible by treating “Workshop excludes weekends” and Workshop as different benefits. All 36 exclusion examples now stop for review, including the 15 that slipped through. I also checked literal names, manual changes, missing lists and selected text.
- At [d7df027](https://github.com/HankkLin/reasoner/commit/d7df02710197a74b7b9705a6d2ddbe8c6c61aeca), two failing tests covered highlighting conditions in the original wording. A regression with literal C++ text surfaced during the refactor and was fixed before publication. A separate comparison on the final build covered 33 literal probes and 5,670 generated inputs. All 297 altered responses were rejected.
- At `8d88d85`, four failing tests covered split section numbers, wrapped headings and missing end lines. A condition spanning lines 3–4 now has one warning. Review line 4 finds the original word. All 10,200 heading formats stopped for review, including 8,400 previously split. Of 30,000 comparisons with the prior parser, 29,876 matched and 124 grouped warnings while still blocking confirmation. Another 136 ambiguous or conflicting inputs stayed blocked.
- `npm run release:check` passed 387 tests in 43 suites twice, including a clean offline install. All 26 staged files matched, digest `5c8fa82979556fcc371e62a29b3a0a46c554dc1bdaf806c2799c37200fea9dab`. Edge passed the same 387 tests. Across three ten-run streaks, maximum analysis took 34 ms, repair including Lean 172 ms and recovery 3,995 ms. The automated typed journey took 8.38 to 9.67 seconds.
- Both [bounded comparisons](docs/VALIDATION.md#bounded-comparisons) passed. Separate local checks compared 20,000 histories for 10,000 catalogs and ran the Lean executable 672 times. Across eligibility, shared payments, placements, renewals and refunds, 7,475,167 synthetic checks returned 4,176,481 conflicts, 2,542,372 possible outcomes and 756,314 unknowns. All proposed repairs passed when rerun with the changed inputs. These comparisons do not extend the proof.
- `npm run verify:public` returned HTTP 200 at 11:04 UTC on December 12. Chrome matched four public products and 13 experience labels. Authenticated and sandbox reads used fixtures. Firefox passed 555 targeted checks at each of two sizes plus 40 imports. The exclusion and document flows passed at eight sizes per browser in Chrome and Edge. I separately checked keyboard and emulated touch at two sizes each. Narrow screens can require scrolling.
- The extracted offline kit passed 124 trials with 20 practice cases and 11 variations. Chrome and Edge each passed 61 accessibility scans across the three presentation pages. All four videos played without dropped frames. A separate moderator sheet passed simulated timing boundaries, export, reset and fresh demo checks. No participant sessions were run. WebKit and human comprehension remain unverified.
- The local launcher passed cold, warm and missing-build checks. Both offline demos, all 14 remote milestone references, both ports, proofs and `npm run release:status` passed. No feedback was pending.

Next, keep the stable preview pinned to M14. For a live pitch, use the sample purchases and check the proof status before presenting. Optional participant observations belong in a separate review.

## After m14 · a standalone browser file for the pitch

Tested [7686ba0](https://github.com/HankkLin/reasoner/commit/7686ba0d236add3a52e6e6d8f62d08db48b5d1b1) on develop. The [local policy demo](http://127.0.0.1:4173/v/7686ba0d236add3a52e6e6d8f62d08db48b5d1b1/) can show the Lean proof. M14 remains the default preview.

- Opening the server build directly from disk gave a blank page. The new build tests first failed without a standalone file. `npm run build:portable` now packages all seven examples, the PDF worker and third-party notices in one movable HTML file. The file calculates locally. It has no account connection, feedback store or proof provider. A successful replay shows Possible.
- Six new tests cover disconnected use, two-page PDF selection with a question, separate grants, notices, missing confirmation, altered proof fields and all six other examples. The comparison case went from three losses in four purchase combinations to zero. Against the server with Lean unavailable, 16,200 calls matched across parsing, analysis, repairs and combinations. Original inputs stayed unchanged.
- `npm run release:check` passed 393 tests in 44 suites twice, including a clean offline install. All 27 staged files matched, digest `8ad61e53b45468e59c363be754dfc18ac4a978b4ff5d6172af4344d1774747de`. The separate HTML file matched both builds and the extracted kit, SHA-256 `56b0371aa340d549c8702f503ce57c2ceebcfca34182352f43251ded4cad29ec`. Edge passed the same 393 tests. Across three ten-run streaks the maximum analysis took 34 ms, repair with Lean 221 ms and recovery 4,016 ms. The automated typed journey took 8.60 to 9.12 seconds.
- Both [bounded comparisons](docs/VALIDATION.md#bounded-comparisons) passed. Independent checks covered 20,000 histories from 10,000 synthetic catalogs, 672 executions of the Lean program, 7,475,167 gallery cases, 10,200 heading formats and 5,670 inputs with possible conditions. These measurements do not extend the proof. At 11:32 UTC on December 12, `npm run verify:public` received HTTP 200 and Chrome matched four products and 13 experience labels. Authenticated and sandbox reads used fixtures.
- The extracted kit passed 248 Chrome and Edge trials split evenly between the file and server. Each run covered 20 cases and 11 variations. I checked separate tabs, keyboard and emulated touch across eight sizes. Each browser played all four recordings without dropped frames and completed all seven chapters and 32 timer cues. No participant sessions were run. The launcher passed cold, warm and missing-build checks. Both ports, proofs, offline demos, all milestone refs and `npm run release:status` passed. No feedback was pending.
- Additional Firefox and WebKit checks are separate from those gates. Windows WebKit intermittently rejected text and PDF files extracted from the ZIP. A plain file input outside Asterisk reproduced 106 failures in 240 reads with whole-second file timestamps. All 660 reads with fractional timestamps passed. Identical bytes supplied directly to the picker worked.

Next, make a failed local file read recoverable without discarding an exception or showing a browser error as a policy result. Check the separate Firefox and WebKit suites and keep the last tested copies available.

## After m14 · practice links and browser compatibility

Tested [d4cb6d6](https://github.com/HankkLin/reasoner/commit/d4cb6d681f85956b149006a0f47475a771709717) on develop. The default preview and all release tags stayed at the published milestones.

- Browser selection now checks the engine name at runtime. The additional runs used Playwright Firefox and WebKit on Windows. A temporary setup had labeled one WebKit run as Firefox. I discarded that comparison. These checks do not establish Safari behavior.
- A temporary missing-file response now retries only the selected file. Permission errors, incomplete bytes and malformed text stop the import. A two-page PDF still blocked confirmation on its refund exception after two simulated read failures. Real files extracted from the ZIP opened in 320 trials on WebKit and 60 in each of Chrome, Edge and Firefox. WebKit still logged some temporary file errors internally. Pasting the relevant text remains available.
- Keyboard navigation now keeps controls below sticky headings and restores the opener when a dialog closes. I checked 1,184 focus transitions across five dialogs in WebKit. The confirmation button fit 20 projector sizes with both three-line and five-line drafts in each engine. The smallest measured clearance below the button was 36 pixels.
- Each of 20 practice cases opens as an editable draft in a fresh tab. Only the case number is read at startup. A sentence waits for explicit review and confirmation. Cancel returns to the example. The extracted kit passed 372 trials across four browsers, split evenly between the file and the local server. These include 11 input variations. The file shows Possible for a successful repair. Only the local server can show Verified.
- `npm run release:check` passed 408 tests in 45 suites twice. All 27 staged files matched the independent build from a clean offline install, digest `71979cf2921dcf8025b8535210698b30b724295806d34ae6019ad33ed33785e6`. The standalone SHA-256 was `3006a555ad8d4743968bd52d1f747ea83eb182e1034e53f24f32ff869283d68f`. Edge passed 408 tests. The separate public read matched four products and 13 experience labels in Chrome at 12:24 UTC. Authenticated and sandbox results used fixtures.
- Windows WebKit passed 407 of 408 tests. The remaining failure was in the question and document workflow. A focused sequence reproduced the failure three times in eleven attempts. The original boundary check worked, then a cursor reset after Undo interrupted Select All. The next paste left the old question at the end. The same failure appeared in Chrome when the test controlled the order of events.

Next, verify the cursor fix and the document recovery checks on develop before changing the default pitch files. The last checked copies are still available.

## After m14 · document recovery and review

Tested [8ff98c5](https://github.com/HankkLin/reasoner/commit/8ff98c5e86528d10c6d5a2be1703ccfbe8e4cc99) on develop. The stable preview and milestone tags are unchanged.

- A fresh selection survives Undo and paste. The repeated sequence passed 50 times in Windows WebKit, 20 in Chrome and 10 each in Firefox and Edge. Replacing a policy with an unreadable file now offers the earlier text. Rereading an unchanged policy retains the selection. Changing whether to include a question requires confirming the scope again.
- The file and local server passed 576 checks across 96 input journeys, including question first, rule first, pasted text and a PDF. Other browser checks covered 144 delayed reads, 96 rejected files, 32 reviews of a 200-paragraph policy and 500 imports of actual files. Windows WebKit still needed retries for some local reads. These were automated tests without participants.
- The rehearsal ran 20 practice cases and 11 edits on six layouts in both modes for 372 trials. A separate public read in Chrome matched four products and 13 experience labels at 12:48 UTC. Authenticated and sandbox checks used fixtures.
- `npm run release:check` passed 416 tests in 45 suites twice. All 27 staged files matched a clean build, digest `8329f8522daae47ca2b5a4e982530bb18e87da915c70b228e490ed4d02a97e9a`. Standalone SHA-256 was `cea89dd766bf44e7c9ddca3c900f56c04f9b224f6c094ccfb674faecbe6a12b3`. Edge and WebKit passed 416 tests each.
- Firefox passed 415 of 416 tests. Jumping to an omitted condition on a 320-pixel screen left the Next match button partly under the heading. Additional short-screen tests showed that navigating back through long paragraphs could leave the match below the dialog.

Next, verify the high-contrast replay and both search fixes. Keep the last checked default pitch files until all four browser runs pass.

## After m14 · document search and high contrast · paused

Tested [64cfea2](https://github.com/HankkLin/reasoner/commit/64cfea2a35fde1167c0f5a7460e05ddbd2cfd940) on develop, including [e4049bd](https://github.com/HankkLin/reasoner/commit/e4049bd4910e0d3e2caa83aa2a76bf35ddf1249a). The default preview and main remain at m14. No milestone tags changed.

- The document picker now keeps the active match and both arrows visible below the heading as the reader jumps to an exception, moves backward or types a new search. The fix preserves the selected paragraphs and scope confirmation. Tests check whether a click reaches the control even when the heading overlaps the scrolling list.
- The original Firefox failure concerned a partially hidden Next match button at 320 pixels wide. New tests also reproduced a hidden result at 568 × 320 in Firefox and Chrome, and at 480 × 280 in Firefox and WebKit. All 17 search tests passed in each of Chrome, Edge, Firefox and WebKit on Windows. An isolated build with the same changes passed 1,760 checks of highlighted words and controls at 39 short window sizes across those browsers.
- High contrast now distinguishes the selected catalog, active event and affected purchase grants even if keyboard focus moves elsewhere. The 16 replay and layout tests passed per browser. The extra checks used emulated forced colors, including reduced motion, resize, forward and reverse playback.
- At 13:21 UTC, Chrome matched four products and 12 experience labels against the response from a public Whop read. Authenticated and sandbox checks used fixtures. No participants were involved.
- `npm run release:check` passed all 422 tests in 45 suites twice. Edge, Firefox and WebKit each passed the same 422 tests. Across 50 rehearsal runs there were no console errors or failed assertions. Maximum recorded times were 60 ms for analysis, 311 ms for the proof and 4189 ms for recovery.
- All 27 build files matched the clean snapshot, digest `d4e6ce0a3a66bcf611412fa1c7a19516f5770f75b62458073b10d16f436e19be`. Standalone SHA-256 was `581a1878734a1f71d2a101099c4dc290caee7a19f161163f212b41061ba41f45`. The 25 local pitch files matched the extracted archive. All 372 practice trials passed across six browser layouts in both modes. The standalone file made no network requests in those trials and reports Possible on repair. Verified requires the matching local Lean service. Windows WebKit still occasionally needs a retry on local file reads.

Paused at the user’s request after completing document search. All M1–M14 checkpoints remain published. No required checks are outstanding. On explicit resume, compare develop with 64cfea2, check local feedback and open the pinned preview at `/v/64cfea2a35fde1167c0f5a7460e05ddbd2cfd940/#practice-01`. The next optional rehearsal is to check the short-screen search with the sample PDF and review the updated presenter links on a second display.

## M15 · technical release

Tested [47aa365](https://github.com/HankkLin/reasoner/commit/47aa36530c1d0adf6d54a59b85218e4440b0cd12) on develop on December 12, 2026. This checkpoint adds documentation and records the results. The [walkthrough](docs/HOW_IT_WORKS.md) covers the supported inputs, how a rule can fail and the scope of the proof.

- All 426 tests in 46 suites passed twice in Chrome through `npm run release:check`, including the independent offline install from a Git archive. Edge, Firefox and WebKit each passed the same 426 tests with no skips. The 50 automated end-to-end runs had no console errors or failed assertions. Maximum recorded times were 49 ms for analysis, 246 ms for Lean and 4206 ms for recovery after an external failure.
- The new browser regression starts with a question and a two-page PDF at 568 × 320. It checks that a search jump leaves the selection intact and that the file, file name and omitted text stay local. After resizing to 1280 × 720, it follows Office hours and Workshop through expiry, repair, comparison and undo. The same check passed with the server and with networking disabled in the standalone file.
- The bounded tests compared 768,320 membership histories and 1,152,000 small graduation plans with independent calculations. Additional local checks covered 10,000 generated catalogs, 20,000 traces, 672 native Lean runs and 16,200 comparisons between the standalone calculations and the server without a proof service. The five smaller examples matched independent calculations in 7,475,167 synthetic cases, including invalid inputs.
- Additional browser checks covered 96 ways of entering the policy, 144 delayed reads, 96 rejected files, 32 repeated reviews of 200 paragraphs and 500 local file reads. No native read error occurred in this run. Keep the recovery path for the earlier intermittent Windows WebKit issue. All 20 practice links opened with unconfirmed inputs in both Chrome modes. The walkthrough reproduced 96 losses in 128 synthetic purchase combinations and zero with the repair.
- Type checking, clean Lean builds, both theorems, the negative control and the bundle review passed. The 27 build files matched between the tested checkout, fresh snapshot and staged preview. SHA-256 for this tested revision was `15f3dd1b1b58e8feac6f30814d77aaa24c9eb890d8aefaa5750cc173cec817af` for the release and `966e11d51d0f93d1c769cf47772a26dc8f5a9b1841e10957026da205600ce1a7` for the standalone HTML. A new revision embeds its own ID and has its own digests.
- At 16:06 UTC the read-only public Whop check returned HTTP 200. Chrome matched four products and 12 experience labels. Authenticated and sandbox scenarios used fixtures. Only the matching local Lean operation can produce **Verified**. The standalone file reports **Possible** for a successful repair. A policy selection can omit relevant terms. The proof covers grant removal for one user.

Human evaluation and pitch work are outside this milestone. No paid calls, production writes, public deployment or submission. No local feedback was pending at the checkpoint.

For publication, repeat the cumulative check on this documentation commit, promote by fast-forward only and verify that `m15`, main and the default preview agree with `npm run release:status`. Check that the previous pinned build and its API still work. Stop at M15. No further implementation is scheduled.

Use the latest published milestone tag to recover the stable revision. Inspect develop for subsequent feature checkpoints before resuming.

## Document analysis · M16 and M17 development

The user resumed the new implementation on December 12, 2026. Keep M15 as the stable preview. Prioritize a working demonstration of both a specific question and an unguided scan, followed by upload, translation, confirmation and corrections. Use remaining time for broader checks. The revised time budget is three and a half hours, targeting 5:15 p.m. Eastern, ahead of the 5:30 deadline.

- [M16 · 59864e9](https://github.com/HankkLin/reasoner/commit/59864e92d0b4ab8895608914de3306f99051a773) passed all 429 tests in 47 suites, type checking, production and standalone builds and proof checks through runGates("m16") on an isolated Git archive with an offline install. Conditional duties, exclusions, signed premises, contradictory input rejection and coverage of finite choices were tested with school, privacy and refund cases.
- [M17 · 7d240f6](https://github.com/HankkLin/reasoner/commit/7d240f6ef1bed28dc7958f12245e10f1bab6333d) adds the fixed Lean program and a matching server receipt. All seven targeted tests passed. 10,000 generated policies matched a separate truth table, including 5,370 conflicts. A test with 8,192 assignments took 122 ms on this machine. The exported question and scan files were checked with Lean. The full cumulative M17 run is in progress.

M17 cumulative checks on the isolated archive of 7d240f6 then passed all 436 tests in 48 suites, including the existing Lean proofs and browser regressions. The first working two-example browser flow is on [3a0ca5a](https://github.com/HankkLin/reasoner/commit/3a0ca5a64085b032b591cdd5fac7f292efbc0199). The browser called Lean six times across school privacy, the exception, a plan change, a missing clause and their reversals. The source download was exercised. This is an intermediate preview, with two manually encoded examples. M15 remains pinned as the stable default.

## M18 through M20 · Local upload preview

The [first upload build](https://github.com/HankkLin/reasoner/commit/13a0e179e9ef12008c2a73131cf0b63855823e49) is available on the project machine at [Analyze a document](http://127.0.0.1:4173/v/13a0e179e9ef12008c2a73131cf0b63855823e49/#analyze). M15 remains the default. These are development checkpoints on develop.

- M18 passed 438 tests in 49 suites on an isolated archive of [4bb8571](https://github.com/HankkLin/reasoner/commit/4bb8571ba83e64b6e3dffe3559fff435a59f26c9). The first build of 490ae89 triggered the standalone bundle guard. Removing the server import from that build restored the offline check. Tests covered 50 pages, ambiguous reading order, empty pages, corrections, failed file replacement, manual transcription and editing after a result.
- [M19](https://github.com/HankkLin/reasoner/commit/899a9715997f54dfddc9fdbe4cd241a580acfd69) validates page citations and structured rules, requires explicit consent and keeps the key on the server. Four provider tests in m19.test.ts used simulated responses. A read-only model list request authenticated, with no paid inference. Live translation quality remains unmeasured.
- M20 passed 444 tests in 51 suites in an isolated archive of 13a0e17. This includes the four M19 tests, the standalone guard, real file selection in a browser, a simulated translation followed by a native check, the manual route and six sample checks with edits and undo. The user received the upload link.

Downloaded the public [Apple privacy policy](https://www.apple.com/legal/privacy/pdfs/apple-privacy-policy-en-ww.pdf), [Duke circulation rules](https://library.fuqua.duke.edu/docs/circulate.pdf) and [Bronx Community College library policy](https://www.bcc.cuny.edu/wp-content/uploads/2024/07/access-services-updated-policy-jan.-2024-final-1.pdf) into ignored local storage. The PDFs had 1, 3 and 12 pages respectively. Apple's unusually tall page yielded 29,423 characters and a reading-order warning. I compared passages to the originals, entered interpretations using the actual file controls and manual editor, checked seven answers and reran the downloaded files with Lean. All seven matched the selected clauses, including the distinction between a necessary and a sufficient condition for a library visitor. This does not test automatic translation or establish a whole-document result. No live account was queried for eligibility.

## December 12 · Implementation paused after the M21 component checks

The [reader recovery](https://github.com/HankkLin/reasoner/commit/aada312b24f4cea8afff2128d45971c690e52096) passed 66 browser tests. Apple's public PDF moved from the old layout error into general review with 29,423 characters. The isolated cumulative run through M21 on [a96f6fa](https://github.com/HankkLin/reasoner/commit/a96f6fa98fc066525bb6e07fb6d4695e9e3b8b9b) finished with 449 tests passing in 52 suites. This covers formal consequences, possible missing observations, the plan change, a separate grant and conditional outcomes. The run excludes the subsequent local prompt edit in `server/translate.ts`.

Twenty live translation requests ran on ten development inputs across two prompt versions. The private usage ledger estimated $0.107708 in total against the authorized $2 cap for synthetic rules and public policy excerpts. There was no second explanation call and no independent end-to-end evaluation. A reserve-item trial translated a question about permission into a claim about prohibition. A positive Lean result on that claim would reverse the answer if shown directly. Another trial merged registration before and after switching plans. Preserve these as development regressions.

Resumed at 2:47 p.m. Eastern on December 12. The new [plan](docs/PLAN.md) and [acceptance checks](docs/VALIDATION.md#document-analysis-acceptance) prioritize one automatic action with live translation, Lean and live explanation. The user removed the aggregate budget and hourly quota and requested economical per-analysis limits and low concurrency. Keep M15 stable. Stop before 5:30 p.m. Eastern.

## December 12 · First automatic development preview

The [first connected revision](https://github.com/HankkLin/reasoner/commit/f17b7c9ed5d77147cdf938e7382a0030cc056c04) passed 452 offline tests in 53 suites in a clean archive through M22. It is a development checkpoint. In browser trials a full [pool policy](https://www.ci.pickerington.oh.us/cdn/2026-Pool-Rules.pdf) answered the glass-bottle question and a blank [meeting-room scan](https://www.urbandalelibrary.org/sites/default/files/2026-02/Meeting-Room-Use-Policy-2026.pdf) checked selected rules. Both used live translation, native Lean, live explanation and an independently executed download. Other first attempts produced incomplete interpretations and incorrect scope. These trials remain development evidence.

The user reported repeated failures for full privacy policies and inadequate upload capacity. In two full Apple scans on that version one explanation was missing. An intermediate version mapped a permission and its opposite as a scope restriction and produced a false conflict. A regression reproduced this. The server now prohibits scope restrictions on outcomes, restores citations from numbered passages, checks context during explanation and permits one bounded retry for broken references. Type checking and 14 targeted tests passed. False conclusions still block promotion. Next compare current model families on the same public and synthetic cases, enlarge document capacity and verify long uploads.

### Model comparison and larger document input

Compared nine fixed development inputs across GPT-5.4 mini, GPT-6 Luna, GPT-6.1 Terra and GPT-6.2 Sol at low reasoning, with additional Luna and Terra medium trials. At low effort Luna missed the overlap, the missing time link and the school conflict. Terra missed the school conflict. Sol got those cases right, maintained the independent purchase and left an ambiguous reference unsettled. Medium effort restored several missing links. These cases were used for development. See [current pricing](https://developers.openai.com/api/docs/pricing) and the [migration guide](https://developers.openai.com/api/docs/guides/latest-model).

The new document listener on port 4183 keeps the original stable listener on 4173 unchanged. The browser now accepts a 50 MB text PDF of up to 500 pages, with a two-million-character limit on extraction, or up to 2 MB of UTF-8 text. The analysis route alone accepts larger requests. Very large sources disclose limited coverage. Input sizes route to Sol, Terra or Luna, with Terra for explanation. The per-analysis guard estimates spend in microdollars using regular uncached rates. Primary checks passed in 36 tests across seven suites, plus type checking.

On the intermediate large-input build, real uploads of a 25-page Google privacy policy and a 57-page Microsoft privacy statement went from blocked by size to both live stages, a matching Lean receipt and an independently run file. A Microsoft services agreement failed reference checks. Cloudflare's reading was withheld for a mistranslation. The Basics' terms passed a limited scan while its privacy policy exhausted the output limit. The final edit adds one guarded retry on that specific failure. These results do not qualify the release.

### Replay, evidence and follow-ups

The connected reader now locates passages by position across the text before formalizing long inputs. On a repeat of the six larger development uploads, Microsoft’s agreement and privacy statement, Cloudflare's policy, The Basics' privacy policy, and Apple's consent question reached the complete path. One Apple retention scan was withheld at the explanation check. These are repeat tests and each covers a subset.

The results view now groups identical passages and links into highlighted page text. Changing an external condition rechecks the model locally. A repeat in the same tab reuses the exact question until the source changes. Users can request a fresh reading. In a live two-question Apple browser journey the two full analyses cost an estimated $0.007468 and $0.008140. The changed premise produced an undetermined result through one local request. Undo and exact repeat used no additional provider calls. A phone screenshot revealed a wrapping issue in the Yes marker, now corrected. The 14 UI and integration checks in M20 and M22 passed on Chrome, Edge, Firefox and WebKit after the explicit re-read action was added. Next add per-document proofs and independent validation.

### Per-document theorem checking

Added a kernel-checked proof for each automatic result and hypothetical change. The generated theorems refer to numbered propositions only. A local Lean process checks the exact theorem block and reports its axioms. The client rebuilds that block and verifies the receipt and fingerprint. The technical download contains the same code.

Type checking passed. Four regression suites passed 22 tests including nine generated cases for all verdicts. Compiling 70 per-case theorems from 34 earlier native results succeeded. In six subsequent real browser runs, school confidentiality produced the correct three-rule conflict, the plan switch produced a five-rule Yes, deleting the link left the result open, and a perpetual purchase still granted access. Apple's public policy completed a scoped scan and the notice opt-out question. I re-ran all six exported files with Lean. The development examples are excluded from the unseen score.

### Independent panel A · baseline and arithmetic follow-up

Panel A tried 50 anonymized public inputs through the browser on `b69fcb8`. The full check and downloaded Lean file succeeded in 41. ShARC completed 25/30 with 6 matching labels, 18 unresolved binary questions and 1 opposite label. Regulatory pairs completed 16/20 with 10 matching labels, 6 misses, no false alarms on the completed neutral pairs, and 4 incomplete attempts. All 50 had usage data. Median response time 6.299 seconds, median conservative estimate $0.007473, sum $0.377760. These are reference comparisons only. Some labels ask for eligibility under a listed test rather than an unconditional guarantee. Some pairs differ but can be followed together. One field with two exact required values was a real miss. Keep this baseline even after fixes. No promotion.

Added measured facts, ordered thresholds, whole-number intervals and Lean arithmetic proofs for supported age, count and duration comparisons. The explicit extraction schema was initially invalid because a keyword filter removed a property called minimum. Live API checks caught the error, now covered by a regression. The nine development translations at matching Sol settings retained the important overlap, missing link and school verdicts. Type checking and 26 tests across five suites passed. In live browser checks, Lean proved the conflict throughout ages 16–17, proved compliance for distinct age bands, and the 14-day pass case answered No on day 13. Changing the value to 14, 3, then 8,000 and restoring the original yielded Yes, No, Yes, No with no additional model call.

### Single-valued fields, distinct requirements and eligibility

Lean proved that two distinct required values for the same entry cannot both be supplied. It left separate fields unconstrained. For compatible rules it can now show whether one entails the other or a circumstance separates them. On the previous public amount case, a live repeat produced a conflict and a checked proof. The original miss remains in panel A. Type checking and the M19 and M23 suites passed 11 tests.

The automatic reader distinguishes meeting listed requirements from guaranteed approval. It shows the reason and up to three verified passages when a relevant interpretation remains uncertain. Invalid references lead to no evidence or verdict. The nine matching development translations retained the intended outcomes for the time gap, plan switch and school case. One public age example now answers the eligibility question within the stated age test. The farm use and country list questions remained unresolved, and a leave example failed validation. These are repeats only. Type checking and 20 tests across M20, M22 and M23 passed on Chrome, including opening and clearing evidence for a withheld result.

### Multiple topics in long documents

A long blank scan now locates up to two related groups of clauses across the document, runs separate proof checks and explanations in sequence and shows verified conflicts first. Switching topics is local. Both topics share a cost limit and one retry. The reader warns about missing results and partial coverage. A direct question still uses one group. The M19, M20, M22 and M23 suites passed 27 tests on Chrome before the navigation title wording change.

On the development build, Apple and Cloudflare yielded two live topics each. Both exported files in each case compiled again. Apple's notice question answered No. Google's terms produced one supported result and one missing topic. The Microsoft advertising question was withheld as too broad. A Microsoft billing scan produced a potential false positive. The interpreter had treated an action that will happen as an obligation, in conflict with a waiver. The formal proof succeeded for that interpretation, demonstrating why proof checks alone cannot score fidelity. Keep the earlier preview active until this is addressed.

### When an act is required, performed or allowed

The earlier Microsoft case exposed a material difference between a commitment to act and a requirement. A single interpretation instruction and typed roles now separate an act, the duty to do it and permission. The checker adds one-way constraints for compliant behavior. It proves concrete cases of voluntary action or unused permission where the policy permits them. The proof generator prefers situations where the relevant clauses actually apply together.

A live repeat of the real billing page now finds compatible rules with a checked voluntary correction. A voluntary signature and an unused permission are also consistent. Permission alone left the question of a duty open. A confidentiality ban still conflicted with a notification duty, as did the earlier school case. All six browser runs used live interpretation and explanation and reran their Lean downloads. On nine matched development translations the missing time link remained undetermined, the purchase and switch stayed Yes, the ambiguous case was withheld and the school conflict remained. These are regression checks, not new validation scores.

### Sufficient combinations and evidence for each premise

The document preview moved to `9a3d7f4` after six real browser uploads on that revision. Apple and Microsoft yielded two checked topics each. The two questions about important notices and personalized advertising produced No and Yes respectively, with cited limits. The billing page remained compatible and the Pro switch retained its five-step Yes. Repeated full scans can select different topics. Navigation labels from the passage search may be broader than the clauses finally translated. A scope warning remains essential.

Lean now verifies combinations of circumstances that settle an otherwise conditional question, and can remove irrelevant starting assumptions from the support for a conclusion or conflict. It checks the implication and a feasible example. For each retained premise it checks a counterexample with the other conditions intact. Only input facts are suggested as missing circumstances in automatic cases. Compiled 369 theorems across 85 existing readings with no warnings before suppressing unrelated action examples on conflict reports. Chrome passed 25 tests in M21–M23. Six additional live development uploads passed with downloaded proofs. A permit and a reservation together settled the studio question. The school conflict required three circumstances. They remain regression examples.

### Open questions and interpretation limits

Questions such as “What happens if I switch plans?” now keep their original wording. For a consistent reading Lean proves each consequence common to all compliant choices, separately from conditional rules. The five-step plan switch produced five such theorems. The proof of pass closure and access loss initially came with text about an unmodeled refund. Restricting explanations to numbered evidence removed the extra claim on two repeat trials.

Chrome passed 30 tests in M19, M20, M22 and M23 on the initial open-question build. A repeat after the evidence change completed eight live journeys. The initial broad Apple privacy question had failed. With the scope instruction updated, that question and the more specific deletion refusal question returned bounded answers and rerunnable proofs. The Microsoft personalized ads question was withheld for overbroad scope. Of the nine matched development translations the ambiguous question changed from withheld to undetermined, and the museum visitor case changed from clear to an unresolved exception. The linked and missing-link switch cases, purchase overlap and school verdicts remained as expected. A proof does not establish faithful interpretation or exhaustive coverage.

### Navigation labels and candidate checks

The two topic titles now come from the clauses used in the explanation. The M22 suite passed all 15 controls. Apple, Microsoft, Google terms and Cloudflare each returned two live topics with separately rerun proofs. These repeat scans took 15.982–22.409 seconds and cost an estimated $0.026423–$0.032075 each.

Added M24 verification for the complete checkout and clean archive. The three new offline controls passed on Chrome, Edge, Firefox and WebKit. They cover switching topics, inspecting and exporting the right proof, narrow layouts and accessibility, cache reuse, rejection of corrupted secondary proof evidence, cancellation, double submission, stale answers, and fabricated quotes. They do not count as model evaluations. Full cumulative checks and panel B are still pending.

### Several conflicts in one reading

For each blocked situation the checker can now find up to two additional distinct minimal groups alongside the native result. Lean checks reachability, incompatibility and a witness after removing each rule in each group. The first live school-trip scan omitted the child rules and caught only the adult conflict. A compact scan now keeps both if they fit. The two independent groups were proved on both subsequent repeats and on the badge/key and voting/identification controls.

A dense 51-line billing page could not fit one compact scan and was withheld. Routing blank scans with more source lines than rule slots through topic selection restored the billing and cancellation topics on a live repeat. The museum case was withheld for an uncertain permission exception. A broad Apple question remained sensitive to coverage, while the specific deletion and plan-switch questions were answered. Chrome passed 27 checks across M22–M24. The nine matching translation comparisons retained the school and switch results, with missing links and the ambiguous pass unresolved. Added a guide to the new reader separate from the membership manual.

### Before the independent reserve

A focused question that lacks context can now use the single repair allowance to read additional nearby lines. The replacement must address the same task, resolve the uncertainty and cite at least one newly included line. A control with new evidence and a control that just changed the answer passed. The M19 and M22 suites passed all 23 checks. The live repeats for three Apple questions required no expansion. All three reached checked explanations. The Microsoft personalized ads question was withheld for scope, so this run does not demonstrate recovery on live input.

Next, freeze panel B on a clean committed build. Use only the independent sources and question fields in live requests. Report first attempts before discussing any tuning. Run the seven fresh PDF journeys separately. Keep M15 stable until the independent quality requirements hold.

### Independent panel B and proof stress check

Frozen candidate `7dce71b` completed 40 of 50 first attempts, with 17/50 exact label matches. All 50 recorded live usage. The question panel completed 22/30. Seven definite answers matched, none were reversed, 15 were conditional or undetermined and eight incomplete. The regulatory pairs completed 18/20. One of ten labeled conflicts was detected, eight were missed and one was withheld. Nine neutral pairs returned clear and one was withheld. No completed neutral pair had a false alarm. Median response time 6.066 seconds. The 93 metered calls used 182,791 input and 20,070 output tokens. Estimated median $0.009790 per case, maximum $0.015355, total $0.499823. All 40 completed downloads ran again with Lean, checking 169 document theorems. M20, M22 and M24 passed 22 checks in each of Chrome, Edge, Firefox and WebKit. No promotion.

Review of the mismatches found a distinction between different standards and joint impossibility. Requiring advance notice of four days and of two days can be satisfied together. Treat the differing thresholds as material and show their consequences. Do not retroactively change the scores. The assessment of those thresholds was too weak because the Boolean interpretation did not capture their ordering.

A separate 192-policy offline stress test exposed failed proof generation on large closed propositions and cyclic implications. Replaced the closed witness tactic with simplification and added a second bounded proof attempt on simplified hypotheses. All 1,600 generated theorems then checked across the same 192 cases. These include 127 additional conflicts and 118 proofs of sufficient combinations. The two new regression cases failed before the fix. Twelve M23 and M24 tests passed afterward. This compiler correction postdates panel B.

### M23 · Numeric limits and the third independent panel

On `79778d7`, supported nonnegative measurements now preserve strict and inclusive limits at integer endpoints. The Lean file checks threshold order, demonstrates separating values and constructs a rational witness for every permitted combination of thresholds. A number written in words is checked against its cited text. A live repeat that had failed twice because a measurement label exceeded 92 characters completed after applying the same bound to all labels during generation. Six live regressions completed with downloaded proofs. A separate stress check on `e6671e2` ran 1,040 Lean statements for 60 two- through five-threshold models. The 18 compatible and 42 incompatible outcomes matched the independent comparison. This checks the compiler, not text interpretation.

Panel C on [e6671e2](https://github.com/HankkLin/reasoner/commit/e6671e2d9bf9f37fd362e02b32a0a554cd9c9bbe) completed 35/40 first attempts. The strict reference match was 16/40. Of the 20 questions, six matched, twelve returned conditional or undetermined results and two were withheld. No definitive answer reversed the reference. Of the ten labeled conflicts, one was detected, seven were missed and two were withheld. Nine neutral pairs returned clear and one was withheld. All 35 complete downloads ran again with 175 checked theorems. The 76 metered calls used 158,456 input and 16,299 output tokens. Median latency was 6.244 seconds. Estimated median cost was $0.010297, maximum $0.013854 and total $0.427128.

Review found genuine problems with assuming a mandatory action could happen even when infeasible and assuming that two designations could share a slot. Other misses involved compatible but different requirements. For example, two notices can go to different recipients. A matched eligibility label could still depend on an inferred approval status. The counts are label agreement, not estimates of faithful interpretation. M23 remains below the release requirements.

### First attempts with real public policies

All seven new full-file uploads reached a cited answer and rerunnable proof on `e6671e2`. The eight topic downloads contained 42 theorems. Five files used selected sections. Two of those reported another unchecked topic. Median latency was 10.488 seconds, median estimated cost $0.016235 and total $0.146511 for 26 metered calls. These are unscored observations, since the questions have no independent answer key.

- The [University of Hawaiʻi circulation policy](https://westoahu.hawaii.edu/library/wp-content/uploads/2021/08/UH_CircPolicy_Rev_Aug022021.pdf#page=5) produced a conditional conflict between sections 9(C) and 9(D). If a library error creates a fine on a lost item, cancellation is both required and precluded under the same interpretation. Section 9 does not establish that every such case occurs. The separate recall topic was unchecked.
- The [South Dakota borrowing policy](https://www.usd.edu/-/media/Project/USD/DotEdu/Academics/Libraries/ID-Weeks-Library/Library-Services/ILLBorrowingPolicy.pdf) left renewal to the lender. The [Milton school handbook](https://www.milton.k12.wi.us/wp-content/uploads/2024/06/23-24-SDM-Student-Technology-Acceptable-Use-Handbook.pdf) yielded a decision about loaning a device. The [GSP reservation terms](https://gspairport.com/wp-content/uploads/2026/11/GSP_Terms-and-Conditions_Website_10.23_FINAL.pdf) produced a conditional cancellation explanation.
- [Luxembourg Airport](https://www.lux-airport.lu/wp-content/uploads/2023/02/Conditions-generales-Parking-2022-v12-EN-clean.pdf) produced two parking topics. [Seattle](https://seattle.gov/documents/departments/tech/privacy/cos-privacy-program.pdf) produced one topic and an unchecked topic. [Accela](https://www.accela.com/wp-content/uploads/2025/12/PublicStuff-Privacy-12.15.25-9.pdf) yielded a qualified response on deletion requests.

The separate [PolicyQA](https://aclanthology.org/2020.findings-emnlp.66/) test used all provided contexts per site and one independently written question each. The frozen input digest was `4fc68d7820ad6470b2a7541e1e84b26263a5e2f282152b8f807a18728b965de3`. Fifteen of 20 completed, with 43 rerun theorems. Nine of 20 cited an annotated paragraph and six included a reference span. Five were withheld. Some returned a different valid example of a user choice, while others cited tangential material or omitted a collection method. The 45 calls cost an estimated $0.280069 in total. These are separate evidence retrieval measures.

Repeat Apple PDF scans on this build completed for both refusal grounds and personal data treatment. The refusal and broad choices questions also completed. The switch example returned yes. These repeats do not enter the independent scores. Chrome, Edge, Firefox and WebKit each passed 22 interaction checks on this build. The later visual simplification is scheduled in [the plan](docs/PLAN.md#later--minimalist-redesign).

The full M24 technical check for `e6671e2` passed all 482 tests in 55 suites twice, including the clean archive and an offline locked dependency installation. Server, web and native proof artifacts matched (`17c5e3064152c5230a6bd9b6988663c02b5576c0c4629cba0534a5f63981f459`), as did the standalone page (`37cec6df751d53d5fe5811d5411b9e634c6c441e95efbdede7960023237524af`). This leaves M23 open and M24 release withheld. The stable preview and main remain on M15. Next, check infeasible obligations, demonstrate the effect of a hypothetical one-choice limit, freeze a disjoint set of questions and repeat the cumulative run.

## December 12 · Independent panel D

**M23 remains open.** [d8af031](https://github.com/HankkLin/reasoner/commit/d8af031c1fb356738d56f0024e91c39f99459c72) completed 42 of 50 first attempts (84%). Seventeen matched the external labels (34%). The targets are 95% completion, 90% correctness and zero confidently wrong answers. Label agreement alone does not establish a faithful interpretation. Every attempt used the live upload path. Reference answers were kept out of requests. The [selection and digests](docs/VALIDATION.md#december-12--frozen-results-and-checks-for-the-next-evaluation) are fixed.

| Independent cases | Completed | Matched | What happened on the other attempts |
| --- | --- | --- | --- |
| 30 questions in five new subject areas | 24 | 4 | Seven conditional, 12 undetermined, one opposite answer and six incomplete |
| 10 labeled conflicts | 9 | 4 | Five missed and one incomplete |
| 10 neutral pairs | 9 | 9 | One incomplete and no false alarms among completed pairs |

The opposite answer was a vehicle case. The supplied passage stated a general restriction and lacked the exception needed for the reference answer. Keep that disagreement in the results. On two other cases, Lean showed that a required action was impossible under a reachable condition. Two additional pairs had a proof that *adding* a single-choice constraint would create a conflict. Their text did not establish that constraint, so the hypothetical results received no credit.

All 42 completed proof downloads ran again with Lean, including 205 document-specific theorems. Median latency was 6.369 seconds. The 95 calls used 213,604 input and 20,787 output tokens. Estimated costs were $0.010610 median, $0.016110 maximum and $0.562443 total. Sol accounted for $0.489808 and Terra for $0.072635.

The separate PolicyQA panel Q completed 12 of 18 attempts. Ten cited an annotated paragraph and nine included an annotated answer span. Six were incomplete. All 57 document theorems in the 12 downloads ran again. Median latency was 8.385 seconds. The 38 calls used 129,196 input and 11,190 output tokens, with an estimated median of $0.016302 and total of $0.286986. These figures measure evidence retrieval. They do not score the explanation.

### Written quantities and complete file uploads

The first attempts on three new residence policies all loaded their full PDFs and all three failed to produce a verified answer to the question about the length of an overnight stay. These are unscored first attempts. An observed failure was rejecting a cited whole-number threshold because the policy spelled out the limit.

[The source check](https://github.com/HankkLin/reasoner/commit/f004602d8eb5ac845a72d742fc07fd0ff83a4d14) recognizes written English quantities from zero to ninety-nine in supported limits, assignments and questions. The regression checks that the cited count is present, rejects four when the question says fourteen or four hundred and reruns the Lean proof. All three files completed on an intermediate repeat. On the exact commit, two of three completed. A different model reading can still change the result.

| Full PDF | Four consecutive nights in one week, asked twice with “four” and “4” |
| --- | --- |
| [Northeastern, 48 pages](https://housing.northeastern.edu/wp-content/uploads/2025/08/Guide-to-Residence-Hall-Living-AY25-26-Final.pdf#page=11) | Both returned no and cited the three-consecutive-night limit. |
| [George Mason, 35 pages](https://webdocs.gmu.edu/wp-content/uploads/Resident_Student_Handbook_FINAL.pdf#page=17) | Both displayed “It depends” and cited two approvals. One interpretation treated them as sufficient, the other only as necessary. This difference in meaning remains unresolved. |
| [UConn, 16 pages](https://campushousing.media.uconn.edu/wp-content/uploads/sites/3384/2026/05/2026-2027-Housing-Contract-draft-4.29.26.pdf#page=12) | Both withheld a checked answer. The source counts days and the question counts nights. |

These six live regression attempts cost an estimated $0.090765 in total. Four returned proofs and all 26 case-specific theorems reran. The interpretations and evidence differed even when the visible verdict agreed. None of these repeats replaces a first attempt.

Eight separate live regressions on the same commit completed six checks with 39 rerun theorems. They included the three open-ended guest questions, the Apple and Hawaiʻi scans, the plan switch, and two earlier public examples. UConn and the Hawaiʻi scan were withheld. In particular, the newer scan did not consistently recover the earlier conditional library conflict. Apple returned two checked topics within a partial reading. The Pro-to-Plus example traced continued registration to retained Chat access.

A further Apple session used one file, a deletion question, a local change and undo, an exact repeat, and a second question about purchase notices. Two full analyses cost an estimated $0.017892 and $0.010524. Changing the premise used one local reasoning request. Undo and the exact repeat used no provider calls. Both downloads ran again with eight document-specific theorems between them. Reset removed the question and source. The upload boundary checks separately covered 500 versus 501 pages, the PDF byte limit and one extra byte, and the text byte limit and one extra byte.

### Two fresh handbooks on the written-number build

The question for both files was “May my overnight guest stay four consecutive nights in the same week?” The test selected two new housing handbooks by their URLs, submitted the complete PDFs through the browser before inspecting their content and supplied no reference answer. Both produced a partial reading. The six live calls cost an estimated $0.029221 in total. Both downloads reran, each checking feasibility, the conclusion and two arithmetic statements. Both trials are unscored.

For a negative control, two private copies changed only the goal of the generated `derivedAnswer` theorem from a denial to an approval. Lean accepted both originals and rejected both reversed conclusions with a type mismatch. This tests the implication from the modeled premises. The omitted exception below illustrates why source fidelity must be evaluated separately.

- The [Southern Connecticut guide, page 15](https://inside.southernct.edu/sites/default/files/inline-files/student-guide-to-living-on-campus.pdf#page=15) gave a negative answer in 7.445 seconds and correctly identified a two-night limit for a Sunday-through-Saturday week. The application retained source page numbers 2–28 from the 28-page PDF.
- The [Texas A&M handbook, page 36](https://reslife.tamu.edu/wp-content/uploads/Res-Hall-and-Apartment-Handbook-Fall-2025.pdf#page=36) gave a negative answer in 10.196 seconds and cited the ordinary two-consecutive-night limit. Its explanation missed a nearby provision about possible exceptions in Gardens Apartments. In a separate question about helping after the birth of a child, the reader found that provision and withheld a definitive result. The policy did not settle whether this exception waived the duration limit. That later attempt cost an estimated $0.023715 and did not produce a checked answer. The original omission remains open.

### M24 · Development preview

On `d8af031`, the complete `npm run verify -- --through m24` command passed 484 tests in 55 suites twice with an independent offline installation. This includes the separate 10,000 generated policy comparisons. Browser, server and proof artifacts matched (`1492cd507a16a3c8df8bdd5f0c489d2267a55ef2443c2e21e49a74fe88f10187`). The standalone HTML also matched (`59deb89516d72f36504255c1f3f4a640d06584c45893c578286c6d6c67d3787e`). Chrome, Edge, Firefox and WebKit each passed 23 targeted interactions.

The [development reader](http://127.0.0.1:4183/) now opens `f004602`. Open a new tab to use the updated revision. An isolated browser switch and rollback preserved the original tab, with matching API revisions throughout. On the actual development listener, opening the Apple PDF enabled Analyze at 1280, 390 and 320 pixels. Clearing the form sent no request. The [stable preview](http://127.0.0.1:4173/) remains on `6274311` (M15).

On `f004602`, both the clean Git archive and a separate copy with all 184 tracked files identical passed the same 485 checks in 55 suites without skips. Each used an isolated installation and ran type checking, the production build, Lean compilation and the cumulative M24 tests. M20, M22 and M24 passed 23 interactions in each of Chrome, Edge, Firefox and WebKit on this version. All 45 browser, server and native proof files from the archive and the independently installed copy matched the running development build (`fedc0c9774b4dc57f429d48fba7eb6f2969a08b9788dfa60b73128985b4d5abc`). Both isolated builds produced the same standalone HTML (`b56ff9b6d264507cc745315947848f59b1371de6cfa268bfd4b6748c465c4929`).

**Next action.** Before another independent evaluation, preserve an untouched set and reproduce the necessary-versus-sufficient approval discrepancy and omitted exception above. Require the translator to ground the reverse implication separately and include nearby exceptions in the scope check. Compare both readings with the original sources before changing a prompt. A future release still needs M23, the full clean checkout and archive command on its final code revision, and M24 promotion checks.

### December 12 · Minimalist document reader

The [redesign](docs/PLAN.md#minimalist-redesign) moved forward on develop at the user's request. Upload, paste and the optional question share one page. Back restores the question and document from the result or the last answer from a follow-up. Editing the underlying source invalidates previous answers. The result leads with the verdict and scope. The supporting passage appears beside it on desktop and opens on demand on a phone. The replay, changes to conditions and Lean proof remain available.

On the local `reader-ui-04` build, type checking, production and standalone builds, the Lean build and bundle checks passed. The 25 checks across M20, M22 and M24 passed in Chrome, Edge, Firefox and WebKit, including the additional approval case. Chrome also passed M18 and M21. At 320, 390, 768 and 1280 pixels, the sample flow retained the file and question on Back, restored focus after viewing the source and preserved the question on file replacement. The 390-pixel result showed a single verdict, scope warning and follow-up button without scrolling.

The browser checks used controlled interpretations and explanations with real local Lean receipts. No paid calls or new accuracy evaluation were made. M23 remains open. The next accuracy work is to check how the translator handles approval and exceptions, as described above. Main and the stable preview stay on M15.

### December 12 · Cited reasoning in the reader

The [development reader](http://127.0.0.1:4183/) serves `84f67b3`. Open **How Asterisk reached this answer** to see the full argument and follow individual citations. In the [Pro example](http://127.0.0.1:4183/v/84f67b3154f9b6890352d450ff177407c2729fce/#analyze/plan), confirm the check, remove §5 and undo. In the [school example](http://127.0.0.1:4183/v/84f67b3154f9b6890352d450ff177407c2729fce/#analyze/school), compare the three responses and try the exception. The local check then shows a compliant response for the same decision. The verdict engine, API and translator are unchanged.

On `84f67b3`, `npm run verify -- --through m24` passed all 491 tests in 55 suites twice, including 10,000 generated policy comparisons per run. The second run used an isolated Git archive and offline install. The 45 browser, server and proof files matched each other and the active reader (`1e92feee43f032070d6e03631372ea2822c1f100829b68c5741fc7c96293b471`). Standalone HTML also matched (`680cea56fce81bbc8e86a4c5cdf71b68be4d7391f40a9152a277bb3656586d7b`). An isolated switch and rollback preserved pinned tabs. The local reader, its prior revision and the stable M15 web and API versions were checked again after the switch.

Five scenarios at 320, 390, 768 and 1280 pixels passed in Chrome, Edge, Firefox and WebKit on the feature build. These covered the Maple Hall sample, a previously saved Southern Connecticut interpretation rechecked locally, multiple citations, the plan change and the school conflict. The tests used controlled document responses and native Lean checks. Detailed arithmetic is limited to matching guest-night evidence. An ambiguous period or unit falls back to the checked relationships.

A separate Firefox check reported the previous width of a hidden condition field after a resize. Opening it confirmed the field fit at 320 pixels in five runs. The M22 test now opens the condition editor and checks both states. After the cumulative run, type checking and all 12 targeted tests passed with this test adjustment in each of the four browsers against the same `84f67b3` build.

No paid calls or new live accuracy evaluation were made. M23 remains open. Main and the stable preview remain on M15. Next, check the translator’s treatment of necessary approval and nearby exceptions against untouched policy examples before release.

### December 13 · GitHub forks demonstration

Open **Explore examples → GitHub forks** in the document reader. This prepared interpretation of the [GitHub Terms of Service](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service) covers a personal account and original public code without a separate license. **Confirm and check** gives Yes. **Add a fork** changes only the fork history. The §D.3 exception leaves termination of the §D.4 license undetermined. **Undo change** restores Yes. The demo cannot establish actual training.

The local development preview serves `github-demo-04`. The live Chrome flow passed at 1280 and 390 pixels, including all four section references and the scope assumption. The regression also checks the direct link at 320 pixels. Type checking, Vite production bundling and bundle review passed. Three browser tests covering the examples and five M21 logic tests passed. Separate Lean kernel checks verified seven theorems without a fork and two with a fork, including witnesses for both license outcomes.

Windows Application Control blocked Lake. This local preview uses the unchanged server and verified native checkers from `84f67b3` in place. A separate simulated PDF test timed out and passed on retry with its checker path pointed at that build. No paid calls or automatic reading of GitHub terms took place. Next, rerun the standard build and unmodified suites when Lake is available. M23 and release validation remain open.
