# Acceptance and promotion checks

At every feature checkpoint test changed behavior. For milestone promotion run all applicable type checks, unit tests, integration tests, production build, health checks and browser smoke tests. Review staged content and browser bundles for secrets. Recompile Lean on formal model changes. Record unavailable checks as outstanding.

## Document analysis acceptance

The [document plan](PLAN.md#work-order-and-cutoff) governs the next preview. Keep deterministic component tests independent of credentials. Run paid validation separately, only on permitted test inputs. Measure tokens, latency and per-analysis cost. Use two concurrent provider calls at most. No hourly quota or total spend target.

### M22 · Working preview

Use a fresh browser session with a real file. Only the file, optional question and Analyze action may be provided. No preselected passages, prewritten rules, named scenarios, fake provider responses, manual approvals or hidden answer keys. Verify two complete journeys on distinct documents.

For documents above the direct translation threshold, include the automatic passage search in the recorded calls and cost. Test a distant exception. Check that every reference still identifies an original passage, including across page boundaries. A search result alone cannot establish an answer. Permit at most one extra reading across the analysis, within the per-analysis cost limit. A malformed structure or truncated output can be repaired. For a focused question with an unresolved interpretation, try a wider reading only when there is additional source text. Reject the replacement if it fails to cite a newly included passage, remains unresolved or changes the task. Keep an incomplete run in the denominator.

- **Scan.** Leave the question blank. Require a real first response, a matching native Lean result and a real second response explaining it. Check the cited passages, whether the situation can happen and whether the requirements conflict in that same situation. Include a consistent policy as a control.
- **Question.** Type an ordinary question. Independently compare the user's question with the formal claim, including actor, time, event, polarity, permissions and exceptions. Check the displayed answer against the source, the claim and the Lean evidence. Ask a follow-up without re-uploading.
- **Usability.** Inspect the first answer on desktop and phone. The answer, key reason and source references must be accessible without opening an editor. Step through the reasoning, open cited passages and inspect the collapsed technical view. Keep the original manual and offline workflows as separate regression checks.
- **Failure handling.** Try unreadable and partially covered files, invented citations, missing rules, a reversed question, unavailable Lean, a failed explanation and an explanation that contradicts Lean. Suppress unsupported certainty and stale results. Record a missing live stage as incomplete even if a fallback works.

### M23 · Independent evaluation

First validate the generated Lean program for each verdict, including direct chains, non-chain consequences, minimal conflicting groups, isolated conditions, infeasible assumptions, qualified cases and open outcomes. Check that a forged theorem fingerprint is rejected. Re-run the complete downloaded file with Lean. Distinguish native enumeration, generated proofs and fidelity to the source. No axiom may be supplied by a user or provider. Only the standard Lean foundations are permitted.

1. Separate development examples from validation before selecting the evaluation documents. Exclude all material already used to tune the product, including the Pro switch, school notice, Apple, Duke and Bronx Community College trials. Preserve a separate untouched reserve for any later build.
2. Freeze the revision, model, prompts, selection criteria and scoring rubric. Select documents independently of results, aiming for 30 across five domains. Use externally authored public policy excerpts or independently labeled public cases within authorization. Prefer existing questions and reference answers from independent authors. Where a trustworthy reference is unavailable, report the result as unscored. Unseen means withheld from this project's development and tuning.
3. Keep reference answers and annotations outside both model requests. Pass only the permitted source and question through the actual upload page. Capture the first result before revealing the reference. Any intervention to choose clauses, fix rules or provide an answer fails the automatic journey.
4. Judge the full result. Require a faithful question and interpretation, valid reasoning, matching source citations, an accurate natural-language explanation and appropriate uncertainty. For contradictions, verify a common actor, effective time and reachable case with no compliant alternative. For a clear finding, verify the stated coverage. A correct yes/no reached through an incorrect interpretation fails.
5. Report attempted, completed, correct, wrong, incomplete, appropriately uncertain, unscored and unrun counts with explicit denominators. Include false alarms, missed conflicts, latency and cost. Keep first-attempt failures in the report. After a fix, the same case measures regression only. Use the untouched reserve for a new independent score. Never infer general accuracy from component tests or a small demonstration.

Target at least 95% automatic completion and 90% correct among independently scored cases. Count incomplete attempts against completion. Require correct citations, matching Lean verdicts, zero confidently wrong answers and no mandatory manual intervention for release. Record the cost of each stage, follow-up savings relative to full analysis, and check cancellation, bounded concurrency, duplicate handling, scope warnings and reversible what-if queries.

### M24 · Release

Run `npm run verify -- --through m24` on a clean committed candidate. Repeat the cumulative checks on a Git archive with an offline install and compare both builds. Record live results separately. Check that topic titles describe the final interpretation, the associated evidence and downloaded proof change together, invalid secondary evidence invalidates the report, and cancellation cannot bring back an old answer. Test one step at a time on Chrome, Edge, Firefox and WebKit. Confirm the local link, revision match, rollback and existing M15 preview. If a required check is missing or a known false conclusion remains, label the build as a development preview and leave main and the stable preview unchanged.

## Automated scenarios

### Continuous acceptance checks

M1 must add a single documented command, `npm run verify -- --through m01`, extending through `m24`. It must run all required checks up to the requested milestone, fail on missing suites, unexpected skips or failures, and report individual outcomes. Reject unknown targets. Test that a deliberately failing assertion causes a nonzero exit, then restore it. Use isolated local test ports and synthetic accounts. Keep screenshots, traces and raw logs private. Never reset the user's preview to run tests.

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
| m20 | On the optional manual path, enter a question and scan a different document, confirm the model, edit and invalidate stale answers. |
| m21 | Check that a user stays registered only with supporting rules, test an exception and a separate grant, and distinguish before and after. |
| m22 | Complete both live journeys above. Separately verify replay, source and downloadable Lean, policy changes, rechecking and undo on large and small screens. |
| m23 | Score the full live pipeline on 30 held-out documents in five domains. Compare 10,000 generated policies separately and keep all unrun checks explicit. |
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

## Frozen public evaluation

The three 50-case panels and the 40-case panel use the [official ShARC test data](https://sharc-data.github.io/data.html) and [English regulatory sentence pairs](https://github.com/schumanng/prompt-based-detection-of-contradictions-and-inconsistencies/tree/main/data/English). The latter are translations of annotated German regulations. The labels describe sentence pairs. They do not certify a real law or determine which interpretation should govern.

Each of the first two panels uses six distinct first-turn ShARC snippets per category, evenly split by the source labels. The five categories are housing, employment, education, benefits across borders and US programs. Use the original scenario and question verbatim, without history or answers. Exclude scenarios with a question over the combined 749-character limit, snippets over 5,000 characters and unsuitable content. Also include ten contradiction and ten neutral pairs with a blank question. Inconsistent and different-context pairs are excluded from the binary score. Exclude repeated passages across panels and token sets with Jaccard similarity above 90%. The deterministic seed, domain patterns and file checksums are in `scripts/independent.ts`.

The evaluation command requires explicit opt-in, a panel letter and a previously built commit. It reads only the two frozen public files in the private isolation folder. Run the three modes of `scripts/public-evaluation.ts` in order. Freeze locks the input hash and server digest. Live-public uses a fresh browser context per case, alternates desktop and phone, uploads the original as anonymous text, verifies the request, checks the rendered verdict, sources and theorem fingerprint and executes the actual download. Score refuses to run until all first attempts have been recorded. Keep failures. Assess label agreement independently of semantic review. For the strict acceptance result every incomplete, uncertain or wrong response counts against the expected binary answer. Investigate matched answers for unsupported premises or explanations before describing them as correct.

Panel A was frozen on `b69fcb8be72ae2cc5a26b9d25d312cc7a5275afa` with input digest `0c46278a6c6c5dc59f2f8cbfa23e6ec860a258a8d8d5f0956b801e4c3a24c39e`. Panel B was frozen on `7dce71b97ce22dd4b6f7c96b3d855f07937e61b9` with input digest `713faece7837fe3207ed4607137ba30777ffa2014e436418e975a52638ca6117`. The remaining distinct work cases cannot support a third set of six. Before opening panel C, fix its quota at two yes and two no questions in each of the same five categories and retain ten contradiction and ten neutral pairs. Keep the previous seed, exclusions, similarity check and scoring. Check the first two digests before freezing C. Report these 20 questions and 20 pairs separately. The smaller question set cannot complete the 30-question gate. Keep labels, document text, browser results and downloads out of the repository.

Panel C was frozen on `e6671e2d9bf9f37fd362e02b32a0a554cd9c9bbe` with digest `4b66323b97be6a1e6b2f1aac78397f8b30e363f88ca7c55159dfc24dd08764cb`. Before opening panel D, choose three yes and three no scenarios for each of five additional subject areas in the same ShARC test set. These cover residency, vehicles, tax credit appeals, business accounting and personal income. Include ten new conflict and ten new neutral regulatory pairs. Verify the three earlier digests and exclude earlier passages. Retain all other rules, including first attempts and unchanged scoring. The subject mix changes, so report each panel separately.

For transmission to the analyzer, use only the original policy and question. Compare the returned claims with the exact clauses after collecting all attempts. Document an overconfident answer, a missed contradiction, or a benchmark label that assumes an unstated premise separately from the strict score. A second run after modifying the implementation is a regression check.

### Additional privacy evidence check

Use the [PolicyQA test file](https://github.com/wasiahmad/PolicyQA/blob/775538bc6d932e9d0dd16975d4373659cf8964fe/data/test.json) with SHA-256 `92929068b7dffa1843f81d661f23da86a64f4a35ffae59fa8d78878277ab9a7f`. Join all provided contexts in source order for each of 20 websites, separated by a blank line. They are historical excerpts and may omit other text. Replace contact email addresses and telephone numbers with placeholders. Select a distinct original question per website by taking the lowest SHA-256 of the seed `asterisk-independent-policy-20261212-v1`, the website title and the trimmed question separated by newlines. Skip previously selected questions case-insensitively. Never provide relevance annotations or answer spans to the analyzer.

Record completion, whether an explanation cites a passage within an annotated paragraph or a quotation containing it, and whether that quote contains an annotated answer span, normalizing whitespace. Include incomplete cases in the denominator. Alternatives can be relevant, and a matched span does not establish that the explanation is accurate. Keep these results separate from yes/no agreement.

### December 12 · Frozen results and checks for the next evaluation

The fourth public panel used [d8af031](https://github.com/HankkLin/reasoner/commit/d8af031c1fb356738d56f0024e91c39f99459c72) with input digest `a47785691477228be0df536beeb0585504cae3cedccd06417f62ef67e89d8c05` and provider digest `aac4163cb8eed57766e59f3c5db700fc23e26ecf6e59296bb63413023fdb93ff`. Earlier digests remained unchanged. All 190 inputs across A through D used distinct passages, though similar scenarios occur. Keep the 50 first attempts in the denominator. Inspect the [recorded outcomes](../PROGRESS.md#december-12--independent-panel-d) before further changes.

The additional privacy panel Q used the [PolicyQA development file](https://github.com/wasiahmad/PolicyQA/blob/775538bc6d932e9d0dd16975d4373659cf8964fe/data/dev.json) at SHA-256 `5ced8cbe6617c132999a57b3ab910fc242501357fc99cbc5a1802f0a1b9ce4bf`, the same revision and provider, and the same seed and span checks as P. Exclude style.com and internetbrands.com before selection for overlap and content screening. Exclude questions previously used in P. The resulting 18 inputs had digest `1cb8ca4c0e339b00532549c32111966d86e10a17eb16740c53dfb42b3d02a6b8`. Keep passage and span coverage separate from correctness.

For the next evaluation, reserve fresh documents before tuning. Keep these December cases as regressions.

- Change only the representation of a count between a numeral and written English. Compare the unit, time window, measured facts, cited exceptions and the formal verdict. Check both whether permission is necessary and whether it is sufficient. Two identical headlines can conceal different claims.
- Compare limits stated in days with stays measured in nights. If the policy omits a conversion, give the sourced limit in its own unit and keep the requested conversion unresolved.
- Repeat a blank scan on the same full policy. Record selected topics and any unexamined passages. A previously missed topic or a failed explanation must remain visible in the results of the evaluation.
- Treat a hypothetical one-choice restriction as a separate assumption. Require explicit support before counting it as an observed contradiction. For an impossible duty, check that the inability and obligation relate to the same action in the same reachable case.
