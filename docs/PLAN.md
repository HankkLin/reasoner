# Asterisk · From document to answer

**Deadline — Saturday, December 12, 2026, before 5:30 p.m. Eastern.** Implementation resumed at 2:47 p.m. Eastern. The document workflow takes priority over secondary features.

## What the user does

**Upload or paste a document, optionally ask a question, then choose Analyze.** A blank question or “Find logical errors” starts a contradiction scan. A specific question asks for a direct answer. An open question such as “What happens after I cancel?” asks for consequences and conditions, without requiring a yes/no claim. The user never has to select a category, locate clauses, define terms, approve rules or supply an expected answer.

The first screen of results gives the answer, why it matters and the passages that support it. For a conflict, show one concrete situation, the incompatible obligations and why every modeled response fails. For a question, distinguish yes, no, depends, insufficient information and conflicting rules. Explain what is missing when the document is silent. Distinguish rights described by the document from a legal determination that would require applicable law and facts outside it.

## What happens after Analyze

1. **Read the file.** Extract text from a PDF, TXT or Markdown file on the device. Preserve page boundaries. Recover uncertain layouts automatically where possible. Tell the user about unreadable or skipped material without making them reconstruct the policy. Give a short data-use and cost notice next to Analyze. Keep provider controls off the main screen.
2. **Read and translate.** For a long document, first use GPT-6 Luna to locate related lines, including definitions and distant exceptions. A blank scan can cover two distinct topics. Check each separately and lead with any verified conflict. Identify gaps and never combine separate checks into a claim about the entire document. Send those lines with neighboring context and original addresses into the translation stage. Short documents go directly to translation. GPT-6.2 Sol handles compact readings. GPT-6.1 Terra and Luna can handle wider selections when the conservative cost estimate requires them. Translate the text and the user's exact question into cited statements, conditions, time-specific states, exceptions and a claim. A scan starts without a proposed conflict. Validate the quotes, page references, identifiers and direction of the question. Treat document content as data. The model supplies neither the verdict nor runnable code.
3. **Lean checks the case.** Convert the validated statements to the fixed Lean program's input. Run the real local checker automatically. Look for a reachable conflict or test the claim and its opposite. For an open question, prove the outcomes that hold in every compliant case. Keep conditional possibilities distinct. Preserve the evidence, source references, scope and result together. Never mark an automatic interpretation as user-confirmed.
4. **Explain.** Use GPT-6.1 Terra with the original question, relevant passages and checked evidence to explain the result in plain language. Keep the verdict and citations under application control. Reject unsupported statements or an explanation that reverses the outcome. If this call fails, show the checked evidence with an explanation-unavailable notice and record the run as incomplete.
5. **Show the answer first.** Offer source passages, step-by-step reasoning and a collapsed **View Lean code · Advanced** section. The reader can ask another question about the same file. A new question or changed document invalidates the previous result.

Lean establishes consequences of the extracted model. It cannot certify that every sentence was translated correctly. If only part of a policy fits the model, identify the covered sections and gaps. Distinguish actions from permissions and obligations. Show which combinations of conditions are sufficient, and what can change when one is removed. A limited check can say “No conflict found in the rules checked.” It cannot clear the entire document. If Lean fails or the interpretation cannot support a conclusion, say so plainly.

## What stays and what changes

| Keep | Change |
| --- | --- |
| PDF recovery, text extraction, page references and secure server-side credentials | Make document upload the entry point. Remove the required reading-order checkbox, paragraph selection and separate provider approval dialog from the main flow. |
| Structured translation, validated citations, the local Lean engine and proof checks | Connect both live model calls and Lean in one action. Check that the formal claim asks exactly what the user asked, including negation and timing. |
| Interactive replay, evidence, optional advanced code and download | Put the answer before the technical material. Hide manual entry, confirmation, correction and undo under optional tools. |
| Existing examples, offline mode, isolated dependencies, M15 stable preview and regression suites | Keep these separate from ordinary uploads. Report component tests, live development runs and independent validation separately. |

## Speed, cost and exploration

### Case-specific Lean proofs

The [Taiwan law formalization](https://github.com/madeyexz/taiwan-law-lean/tree/d6cf2d947faa5e824f0b3e023c284a3a4b74eaa1) separates lookup, a translated interpretation and a theorem over the cases satisfying an interpretation. Apply that distinction to arbitrary policies. The user supplies no proofs. Only fixed templates and locally validated numbers can enter the Lean process.

After the native check, generate and kernel-check new theorems for the uploaded case. For a definite answer, prove both feasibility and the implication. For a conflict, prove the example is reachable, derive a contradiction and exhibit a way to satisfy the remaining conflicting rules when each one is omitted. For a clear finding, supply a choice of compliant outcomes for every allowed starting situation in the extracted model. For uncertainty, construct two possible outcomes and prove sufficient conditions when available. A contradictory premise proves no substantive answer. Show theorem summaries, assumptions, decisions, rule IDs, linked text and the exact proof in the optional technical download.

Extend this to supported quantitative limits with Lean arithmetic. Preserve units, actor and effective time. Do not let a point estimate or a few boundary examples stand in for a quantified claim. Support other clause structures incrementally and surface unsupported interpretations.

### Reuse and request cost

- Reuse the extracted document and its last validated interpretation within the current tab. Reuse exact matches and check a changed premise locally when the symbols and scope match. For a new topic or necessary exception, read the source again. Clear the session on reset or reload.
- Keep the second request compact. Send only the question, checked outcomes and numbered evidence. Measure cost and latency from actual provider usage. Target a median below $0.02 with a conservative $0.10 estimate limit for an analysis. Allow at most two concurrent provider requests, suppress duplicate clicks and respect service rate limits. No total test budget or hourly quota.
- Show the answer first, followed by authentic counterexamples and a coverage summary. Link each relevant step to its original passage. Offer reversible “What if?” checks on observed conditions. Prefer source text highlights when exact PDF coordinates are unavailable. Do not count blocked situations as distinct contradictions.
- Remove the standalone translation endpoint, separate provider approval dialog, hourly throttle, mandatory document checkbox and obsolete styles. Retire the separate client translation workflow. Keep the old scenarios and offline manual tools reachable away from the main path.

## Minimalist redesign

Implemented on develop at the user's request while independent accuracy validation remains open. The document and optional question share one page and can be entered in either order. Back restores the previous question or answer without clearing the document. The stable preview remains on M15.

- **Start with the document.** Give the page one primary action. Make file upload prominent, offer paste as a quiet alternative and keep examples and manual tools out of the main path.
- **Guide the next click.** After loading a document, show its name, an optional question and one prominent Analyze button. Explain in one line that leaving the question blank checks for contradictions. While checking, show progress and a single way to cancel.
- **Lead with the answer.** Put the conclusion, its most important condition or limitation and a short reason first. Use one obvious follow-up action. Reveal citations, replay, changes to assumptions and advanced Lean code progressively. Keep material coverage warnings visible, even when details are collapsed.
- **Give the verdict one meaning.** In the overnight guest test, a large “No” was followed by a smaller “Yes” confirming a premise. Replace that second label with the premise in plain language, such as “Your stay is four nights.” Distinguish an answer that depends on approval from a document that never says whether approval is sufficient. Put “Ask another question” within reach of the answer on a phone.
- **Reduce visual noise.** Use whitespace, consistent type, plain labels and one accent for the next action. Remove competing calls to action and repeated instructions. Keep recovery steps close to the problem. Never ask readers to reconstruct the policy.

Check the path from an empty tab to a result and a second question on desktop and phone. At each step, verify one obvious next action, keyboard order, visible focus, readable contrast, screen reader status, narrow-screen wrapping and a clear way back without losing the file. Track avoidable clicks and wrong turns separately from answer accuracy.
Include a 390-pixel-wide screen with a negative answer and a true premise. The first screen should show one verdict and the scope warning. The reader should be able to ask a follow-up without scrolling through the proof.

## Work order and cutoff

These are target windows in Eastern time. The first ten minutes target a real working path. Report completion only after observing it.

| Target | Work after resumption | Evidence required |
| --- | --- | --- |
| 2:47–3:00 | M22 first working path. Connect upload, translation, Lean and explanation before further polish. | One real browser upload of a fresh permitted document reaches a cited answer through both live calls and Lean, with no manual intervention. Record exactly what failed if this takes longer. |
| 3:00–3:15 | M22 ordinary use. Finish the scan and question paths, simplify the first screen and preserve the document for a follow-up. | A user can complete both tasks from the preview. Show a working link only after a real scan and a separate specific question pass. |
| 3:15–3:45 | M22 answer quality. Fix wrong question direction, merged time states, ignored exceptions, omitted clauses and overconfident explanations. | Recheck known failures in development, then verify source links, uncertainty, stale results and narrow screens. Keep optional controls out of the required path. |
| 3:45–4:30 | M23 independent evaluation. Freeze the build, prompts and scoring rules before opening a fresh test set. | Use the [blind validation protocol](VALIDATION.md#document-analysis-acceptance). Record every first attempt, including wrong answers, missing evidence and timeouts. |
| 4:30–5:00 | Repair failures that change an answer or block an upload. | Keep the original scores. Use a separate untouched set to assess changes. Repeated examples become regression tests. |
| 5:00–5:20 | M24 freeze and verify the candidate. | Run cumulative checks on the exact revision, check the real preview, confirm stable preview and rollback, and record remaining limitations. |
| 5:20–5:30 | Deliver before the cutoff. | Give the working local link, usage instructions, actual results, cost and limitations. Keep M15 stable if release conditions remain open. |

If work resumes later, cut optional UI polish, additional formats, new examples and expanded editing tools first. Preserve the live pipeline, independent testing and time to report limitations. If fewer than 30 independent documents finish, report the actual count and leave the full evaluation open. Never extend the deadline or promote an incomplete result to meet it.

**Boundaries.** Use synthetic rules and public policy documents for live tests. Account for both calls within each request limit. Keep raw documents, keys, private logs and screenshots out of Git. No pitch work, public deployment, production account changes or submission.

## Previous milestones and compatibility requirements

The original examples remain available for regression and offline use. Their approval steps apply to those workflows only.

## Delivery sequence

During a full run each row is a checkpoint in continuous work. Use the matching [self-test](VALIDATION.md) before moving on. Build the repeatable test command in M1. Add tests alongside each feature instead of deferring them to M12. A demo script, a static mock or a passing happy path alone cannot complete a feature.

| Tag | Deliverable | Exit condition |
| --- | --- | --- |
| m00 | Public documentation | Remote branches and baseline tag verified |
| m01 | React, Vite, Node, TypeScript and Vitest foundation | Independent stable and development health checks pass |
| m02 | Asterisk identity and gallery | Keyboard navigation, scenario reset, preview version and feedback available |
| m03 | Lean entitlement model | Shared benefit preservation and repeated revocation proved |
| m04 | Counterexample search | Faulty and corrected policies diverge on a reproducible history |
| m05 | Membership replay | Step through purchase, cancellation and expiration, then reverse a change |
| m06 | Local language parser | Extract, edit and confirm rules. Flag unsupported clauses |
| m07 | Whop adapters | Verify public catalog reads, test isolation and outages, record authenticated coverage separately |
| m08 | Flagship workflow | Complete the creator demonstration in 90 seconds |
| m09 | Graduation solver | Show earliest feasible completion or a blocking dependency |
| m10 | Playable gallery | Each secondary example supports a change and recalculation |
| m11 | Visual polish | Responsive layout and accessible evidence controls pass review |
| m12 | Validation | Complete independent regression and usability review. Record human feedback separately when available |
| m13 | Resilience | Ten consecutive rehearsals succeed |
| m14 | Release candidate | Reproducible build, setup instructions and demo script verified |
| m15 | Technical release freeze | Reproduce both builds, verify question and PDF review through repair in both modes, and match the published tag, main and local preview |

M15 closes the original examples. M16–M21 supplied components for the automatic document workflow. The new acceptance criteria above apply to the integrated product.

| Stage | Observable result |
| --- | --- |
| M16 | Model one decision or plan change with signed propositions, conditions, exceptions and scope constraints. Use one Lean evaluator across domains. |
| M17 | Lean discovers an impossible situation or checks a particular claim, identifies supporting rules and exposes the checked logic. |
| M18 | Paste or read a policy, preserve source references and offer optional layout correction. |
| M19 | Translate source text and the question into structured rules on the server. Preserve independent manual entry for offline use. |
| M20 | Keep manual rule confirmation and checking as an optional advanced path. |
| M21 | Represent one before-and-after transition, cross-clause dependencies and exclusions. Defer longer temporal searches until the core workflow works. |
| M22 | Deliver the automatic upload-to-answer path. Keep replay, linked sources, optional advanced Lean inspection and reversible edits accessible after the result. |
| M23 | Evaluate unseen documents independently through the real upload workflow. Keep synthetic checker comparisons separate. |
| M24 | Verify a reproducible release and rollback. Retain M15 until the applicable gates pass. |

The initial formal scope is a finite set of true/false facts and choices. One signed condition may refer to the absence of a fact. An implication only requires its conclusion when every condition holds. An exception narrows its premise. Never silently convert a permission into an obligation. Keep exclusions from the space of possible situations separate from policy requirements. A proof covers only the model submitted to Lean.

## Legacy example behavior

- Use a warm neutral canvas and a high-contrast asterisk beside conditions that change the outcome. Selecting the mark reveals the evidence and underlying rule. Support keyboard activation, text labels and reduced motion.
- Parse scoped sentences locally. Show original text alongside editable interpretations. Unsupported conditions require correction. Editing a rule invalidates earlier confirmation and analysis.
- Validate scenarios with Zod. Include domain, facts, confirmed rules, assumptions and provenance. Return a verdict, supporting rule IDs, explanation, witness or counterexample, reversible repairs and evidence scope.
- Use Possible for a valid witness, Conflict for a demonstrated violation, Verified only for a matching machine-checked property and Unknown for incomplete input or exhausted computation.
- Provide POST /api/parse, /api/analyze and /api/repair. Provide GET /api/health, /api/verification, /api/whop/products and /api/whop/sandbox/memberships.

## Entitlement proof and replay

Represent grants for one user as pairs of membership and benefit IDs. Remove only matching membership grants on expiration. Disabling renewal alone retains paid access. Search short valid event histories for an example where removing every associated benefit causes a loss.

Prove in Lean that another surviving grant preserves the benefit after revocation, and that revoking the same membership twice has the same effect as once. Use the proved implementation in a fixed local executable accepting bounded JSON with a timeout. Never execute user-supplied code. Bind proof status to the exact policy version. The theorem covers the modeled operation only.

Import authorized product and experience metadata through a read-only server adapter. Ask the creator to confirm benefit mappings. Use isolated sandbox or labeled synthetic histories. Show source and freshness. Never send production membership changes or expose raw account responses.

Default to public GET /api/v1/products with Api-Version-Date set to 2026-12-09-3. Keep authenticated catalog and sandbox reads separately testable. Missing keys must not stop public and offline work. When credentials are absent, exercise the adapters against synthetic HTTP responses and report live private reads as unverified. User confirmation inside the product is exercised by the browser test.

## Other scenarios

Use bounded exact search with pruning and memoization for up to eight courses and six terms. Respect completed courses, strict prerequisite ordering, offering terms, capacity and the target term. Show an earliest schedule and independently validate it. Missing availability yields Unknown.

| Example | Editable test |
| --- | --- |
| String | Resolve incompatible graduation and internship eligibility dates |
| Bilt | Split 198 equally among three people, then raise a 60 cap to 66 |
| Peri | Assign seven students to five slots, then add two slots |
| Netlify | Compare pricing before and after preserving a grandfathered discount |
| Vert | Find a refund example separating purchase-date and delivery-date rules |

Distinguish local illustrations from working sponsor integrations.

## Independent testing

Use localhost ports 5173 and 5174 for development. Serve the stable preview on 4173 with its API on 4174. Route sessions to immutable matching frontend and backend revisions. Keep open sessions pinned until an explicit update. Provide reset and rollback. Test candidate builds separately before switching the default.

Store feedback locally outside Git with revision, scenario, severity, steps and expected behavior. Review at checkpoints. Immediately contain exposure or unusable builds. Fix broken core workflows before promotion and resolve secondary defects before final regression.
