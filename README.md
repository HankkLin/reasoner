# Asterisk

**Upload a document and ask what its rules mean.** Open the [document reader](http://127.0.0.1:4183/). You can type your question before or after adding a document on the same page. Use **Choose a file**, drop a file, or select **Paste text**. **Try a sample** fills in a fictional handbook and a guest policy question. Leave the question blank to check for contradictions. Select **Analyze** when ready.

Read the answer and its scope, then use **Back** to edit your question with the document still loaded. **Ask another question** starts a fresh question on the same document. From there, **Back** returns to the previous answer. Open **Supporting passage** on a phone to see the highlighted text. **How Asterisk reached this answer** includes the replay and checked implications. **View Lean code** includes a downloadable proof.

This is a development preview. It reads text PDFs up to 50 MB and 500 pages, subject to text extraction limits, and UTF-8 TXT or Markdown up to 2 MB. Image-only pages need readable text. Analyze sends the extracted text and question to an external AI service and can incur charges. Keep sensitive documents out of the preview. The local checker verifies the interpretation of selected rules. A limited scan cannot establish that a whole document is consistent or determine legal rights beyond the supplied text.

[How document analysis works](docs/HOW_IT_WORKS.md) explains the stages, assumptions and boundaries. [Progress](PROGRESS.md) separates live results from offline checks.

## Earlier offline examples

**Find the hidden condition that changes a decision.** Asterisk checks a proposed rule against a promise, finds an example where it breaks and lets you try a repair on the same facts.

A student buys lifetime course access, then adds Pro. Both purchases grant the course. Turning off renewal keeps access until the paid period ends. At expiry, removing every benefit in Pro also removes a course the student still owns. Step through the purchases and change one action to see which benefits stay.

The creator policy is hypothetical. It makes no claim about a defect in Whop. The [three-minute pitch](docs/DEMO.md) includes the exact text to enter, a proposed subscription and an offline fallback.

[How Asterisk works](docs/HOW_IT_WORKS.md) walks through a rule, the purchases that expose a conflict and the exact change that fixes it.

### Try the original examples

- Start with the membership example. Enter a short expiry rule such as “When Pro expires, remove all Pro benefits. Keep lifetime access.” Review the action and the benefits of each purchase. Confirm, step to expiry, choose **Repair rule** and open **View proof**.
- Choose **Examples → Graduation plan**. Mark **Foundations** complete and watch the earliest finish move from spring 2028 to spring 2027. The exact search supports eight courses over six terms, then independently validates the schedule.
- Test a new date, payment cap, placement count, discount or refund period in the other five local illustrations. Each supports undo and reset.

Each example supplies a focused question. The offline parser understands a limited vocabulary. It asks for clarification when a condition is unsupported. No model key or account is required.

| Result | Meaning |
| --- | --- |
| Conflict | A specific case breaks the stated condition. |
| Possible | The example works under these assumptions. |
| Verified | The matching Lean operation ran successfully. Its scope is described below. |
| Unknown | A required input is missing or the checker reached its limit. |

## Membership example input

Start with one expiry rule. The question is built in. **Which benefits should the customer keep when this plan ends?** Choose a specific **Benefit to check** during review to follow it through the replay. The verdict still covers all benefits. You can also ask “Will I lose access to Workshop when Gold expires?” or “What happens to Workshop when Gold ends?” with a rule for Gold.

You can ask from a creator’s perspective, too. “When Pro ends, what do they get to keep?” and “Will lifetime access survive when Pro ends?” check all benefits for the student in the example. “When Pro expires, will my student keep access to Course?” follows Course. The checker still needs the actual expiry rule and what each purchase grants. It models one person at a time.

To start with just a question, paste “Will I lose access to Workshop when Gold expires?” into **Proposed rule**. Choose **Review rule → Add missing details**. Select the expiry action in your policy and enter both lists. For the example, select **Remove all plan benefits**, enter `Workshop` under **Lifetime benefits** and `Workshop, Office hours` under **Plan benefits**. Choose **Add to draft** to keep your question and add those details. Check the complete wording, including any exceptions, before confirming. Asterisk gives no verdict from a question alone.

If you already have the policy, choose **Use a document** with the question in the editor or after **Review rule**. Leave **Keep my question** checked, select the purchase lists, rule and applicable exceptions, then choose **Use selected text**. The first line is your question. The line numbers refer to the policy. The question and selection together can use up to 1,200 characters. A different plan name or a second question needs review. Clear the checkbox to start a separate check without the original question.

These shortcuts appear only for one clear question typed or pasted directly. For a document excerpt or a draft with additional clauses, include the expiry rule in the text. A pending refund could change the outcome. Keep that condition with the rule even if the checker must stop.

A cancellation question needs a date boundary. In this example, cancellation stops renewal and access lasts through the paid period. Ask about the plan’s expiry to test that rule. If a policy removes access immediately, keep that condition for separate review.

If the selected policy or a rule with a written question has no benefit lists, both fields start empty. Enter what Lifetime grants and what the plan grants, or import and check the lists during review. A rule typed on its own starts with labeled sample benefits for the demo. Confirm the correct lists before replaying.

If the rule includes exactly one purchase list, **Review rule** asks for the other. Enter the missing benefits, check the new line and choose **Add to draft**. The original wording stays in place. When you use a document, **Added by you** identifies the extra line separately from the selected paragraphs. **Undo replacement** restores the incomplete draft. Review and confirm the completed rule before replaying.

For help with the wording, open **What can I enter?** Fill in the plan, action and both purchases. Choose a benefit to add a question, or leave **All benefits** selected. Check the draft before choosing **Use this rule**. If you already have a draft, you can undo its replacement before you type. The builder runs in the browser. You still review and confirm the rule before a replay.

You can include both purchase lists and one optional question in **Proposed rule**. Name the same plan in the question and the rule. For a multiword plan, use double quotes every time you mention it, as in `When "Gold Plus" expires, remove all "Gold Plus" benefits.`

```text
Lifetime grants: Workshop.
Gold grants: Workshop, Office hours.
When Gold expires, remove all Gold benefits.
Keep lifetime access.
Will Workshop stay when Gold expires?
```

Check the spelling across purchases. If Lifetime lists “Workshop” and Gold lists “Workhsop”, correct the typo before replaying. If those are two real benefits, confirm that they are different. Asterisk flags some near matches in the browser and never merges them. It compares exact names after normalizing spaces and Unicode. Review the complete lists, including product codes and short names.

The checker flags possible conditions in benefit names. Phrases such as “Workshop once payment clears”, “Workshop for 30 days” and “Workshop excludes weekends” can change when a customer has access. Treating the entire phrase as a new benefit could hide an overlap with “Workshop”. Only confirm a literal name such as “After Hours” if access does not depend on the wording. Keep genuine exceptions in the proposed rule, even if that means Asterisk cannot give an answer.

1. Choose **Review rule**. Open **How this was read** to distinguish written clauses, assumptions and manual changes. Confirm what each purchase grants. After editing or importing, **Use written lists** restores both lists from the proposal. **Undo list reset** brings back the edits and their sources.
2. Check that **Workshop** is selected and choose **Confirm and replay**. At expiry, Gold removes Workshop even though Lifetime still covers it. **Repair rule** removes only Gold’s grants. The customer keeps Workshop and loses access to Office hours. Use **Follow** to switch between the two benefits at expiry. Each answer comes from the same replay. The verdict still covers all benefits. **Reset view** returns to the original focus.
3. Open **Compare rules** for the two outcomes on the same purchases. **Download summary** saves a local text file with benefit numbers, build ID and proof scope. It omits benefit names and the original text.
4. Use **Try more purchases** to add up to six hypothetical purchases. **Check combinations** tries every subset of the other purchases at one expiry, up to 128 cases. Each counts once. The counts say nothing about customer frequency. These replays do not extend the proof.

For a longer policy, choose **Use a document**. Paste text or open a UTF-8 `.txt` or `.md` file up to 64 KB. A simple text PDF can be up to 4 MB and 20 pages. The reader runs in this tab. It accepts up to 64 KB of extracted text and 200 paragraphs. Compare the wording with the PDF before proceeding. Images, forms, footnotes and unusual layouts can lose information or change reading order. For scanned, locked, rotated or complex documents, paste the relevant wording yourself.

If an unselected paragraph contains a possible condition, **Review line** jumps to its wording. The jump leaves your selection unchanged. Include every relevant exception, even one far from the rule. These cues can miss qualifiers or flag text about a different purchase.

Choose **Edit text** to reread the source. Returning to **Choose paragraphs** keeps your selection until you edit or replace the text. Confirm the conditions again when you return or change **Keep my question**.

If a replacement file cannot be read, **Restore previous text** brings back the earlier policy in this window. Choose paragraphs again and check every relevant condition. The option disappears when you type, open a readable file, try the sample or close the window.

**Find** works even in a single paragraph. An empty search highlights possible conditions such as “unless” or “except”. Several clues can refer to the same exception. Type a phrase to search for it literally. Enter and Shift+Enter step between occurrences, including repeated words on the same line. Press Escape in the search field to close it. Your selection stays the same.

Keep the question and selection within 1,200 characters, including every relevant condition and exception. The local checker receives the selected text and any question you keep. Closing the dialog clears the source. Review omitted material yourself. Asterisk can catch some adjacent exceptions but cannot tell whether a selection is complete. It asks for clarification on unsupported clauses such as pending refunds. Keep customer data out.

Document input, focused questions and the standalone file are included in m15. The m14 tag retains the original short-rule workflow.

### Open a practice case

Open a new tab with `#practice-01` at the end of the m15 preview address, or open `Asterisk.html#practice-01` in the offline copy. This loads the Workshop proposal above. Try `#practice-03` for a refund exception, `#practice-08` to change a graduation target or `#practice-12` to split a bill.

Cases 01 to 20 supply editable examples. Asterisk reads only the case number when the page loads. Edits stay in this tab and reloading starts the case again. Check the draft and choose **Review rule** or **Review values**. Confirm the details yourself. Closing a sentence without applying it leaves the original example in place.

### Compare graduation dates

For a conflicting plan choose **Compare schedules**. Each row tests a different course as already completed or a higher course limit, until all remaining courses fit within the limit. The planner reruns its exact search for each row. The option selected first is a hypothetical change, with no access to student records. Choose **Try in plan** to see the schedule, or close the dialog to leave the draft untouched. **Undo** restores the prior inputs. If availability is missing, supply it before comparing dates.

### Test a sentence in another example

Choose **Use a sentence** in Graduation plan or any of the five illustrations. Edit the starting wording, then choose **Review values**. Compare the current and proposed fields before you select **Use these values**. You can cancel without applying anything. Unsupported conditions stop at review. You can always change the fields directly.

| Example | Wording to try |
| --- | --- |
| Graduation plan | Can I graduate by May 2028 with up to 3 courses per term? |
| Internship eligibility | Graduate in June 2029. The internship accepts graduates from March 2029 through June 2029. |
| Shared payment | Split $75.50 equally among two people with a $35 cap. |
| Student placements | Place 12 students in 9 slots. |
| Plan renewal | Keep a 15% discount on a $108 plan. The renewal rule keeps the discount. |
| Refund window | Purchased 2028-02-29. Delivered 2028-03-04. Allow refunds within 21 days of purchase. |

The planner accepts May or December in 2027, 2028 or 2029. A new deadline keeps the current courses. A refund proposal can omit both dates to keep them. The customer promise still starts at delivery. Each example checks a bounded question with its own assumptions.

**Draft** marks examples you changed in this tab. Returning to a draft restores the form and recalculates saved inputs. The membership example asks you to confirm the purchase lists again. Changing the plan or replacing its written lists discards those overrides. Reset clears one example. Refreshing the page clears all drafts. This feature does not persist data to browser storage.

## Local setup

Use Git, tar, Node.js 24 or newer with npm, Chrome, and Lean **4.36.0** with Lake. The repository pins the Lean toolchain in `lean-toolchain`. With Elan installed, run `lean --version` from the repository first. Keep the matching Lean binaries available on PATH while serving the preview. Chrome is the default Playwright channel.

In a new checkout run `npm ci` once to populate the local installation and npm cache. On the original Windows workstation start each shell with `. ./private/preflight-1211/activate.ps1` and use its existing locked install. Do not reinstall over the linked dependency tree.

Run `npm run dev` for development at [127.0.0.1:5173](http://127.0.0.1:5173) with the API on port 5174. Restart on server changes.

### Document preview on develop

With the isolated environment active, use a local ignored `private/openai.env` file with a single `OPENAI_API_KEY` entry. Keep the key out of browser settings and Git. Build a clean commit once with `npm run build`, then use `npm run preview:documents`. The local reader opens at [127.0.0.1:4183](http://127.0.0.1:4183/) with the API on 4184. The default revision comes from `.preview/documents.txt` if present, otherwise the current commit at startup. Existing tabs stay on their pinned revision. Reopen the root link to load the selected build.

### Stable preview

From a clean checkout, build once per commit. In PowerShell run the following commands.

```powershell
npm run build
npm run activate -- $(git rev-parse HEAD)
npm run preview
```

Open [127.0.0.1:4173](http://127.0.0.1:4173). Its API runs on port 4174. Check `/api/health` on either port. A build creates an immutable version under `.preview/builds`. If the version is already built, skip the build step. If the server is already running, activation alone updates the default. Feedback is saved only under ignored `private/local`.

Use `npm run activate -- rollback` to restore the previous default. Existing versioned tabs keep the same frontend and API. Open **Preview version** to check the local server and the matching Lean runtime. Use **Recheck** to refresh their status without discarding your draft. Choose **Use default preview** (**Use latest preview** on m14) to return to the active build, which can be older than the one in your tab. Switching discards edits in that tab. Keep previous builds on disk.

### Standalone copy

From a clean commit with the locked packages installed, run `npm run build:portable`. Copy just `.preview/portable/<commit>/Asterisk.html` to the presentation computer. Open the file in a current desktop browser. It needs no installation, server, internet connection or account to run.

Try typing one rule or question. You can read a simple text PDF, change purchase lists, repair a conflict and edit any of the other six examples. The file includes its own PDF reader. Use sample data. Files and drafts stay in the tab and reloading clears them.

Open **Offline copy** for the build number and third-party notices. A successful membership repair shows **Possible** with the limits of the replay. Use the matching server preview for a Lean check, catalog reads and local feedback.

### Verification

Run `npm test` during editing or `npm run verify -- --through m13` for cumulative development checks. Targets start at m01. Each uses fresh loopback ports, independent browser profiles and private logs. Missing suites, skips, failed assertions and invalid milestone names block promotion.

Run `npm run verify -- --through m15` or its alias `npm run release:check` from a clean commit for the complete technical release check. The earlier `npm run verify -- --through m14` target remains available. Both targets repeat their checks in a Git archive with a separate offline `npm ci` from the populated cache. The comparison covers browser assets, API files, the native Lean executable, its manifest and the standalone HTML file. Allow several minutes. Tests do not activate the candidate or change the user's preview. The original workstation stores clean installs inside its isolated environment.

For document analysis, `npm run verify -- --through m24` includes the prior suites and repeats them in the isolated archive. These checks use no paid services. Assess the live document journey separately under the [validation protocol](docs/VALIDATION.md#document-analysis-acceptance).

After publication, `npm run release:status` checks the remote m15 tag and main branch, local main, both stable ports, matching proof and the scripted demonstration with external browser requests blocked. This command requires Git remote access. It makes no publication or account changes.

See [milestones](docs/PLAN.md), [acceptance criteria](docs/VALIDATION.md), [review findings](docs/REVIEW.md) and [tested revisions](PROGRESS.md).

## Following development

Completed features go to [develop](https://github.com/HankkLin/reasoner/tree/develop). Validated milestones go to [main](https://github.com/HankkLin/reasoner/tree/main) and receive [version tags](https://github.com/HankkLin/reasoner/tags). The initial documentation tag is m00.

## What the proof checks

[Policy.lean](formal/Policy.lean) proves that removing one membership for one user leaves a benefit available whenever another grant supports it. It also proves that repeating the removal has no further effect. It assumes correct purchase IDs, benefit mappings and expiry events. It cannot certify those inputs or a live account.

Builds use a clean Lake project with the pinned Lean version. The formal sources, build recipe and toolchain have a reviewed SHA-256 digest in `server/shared/entitlements.ts`. Review any changes and update the binding before building a new policy. The Windows executable uses the shared Lean runtime, so leave the corresponding toolchain bin directory on PATH. `GET /api/verification` checks the local executable and reports its scope and source digest. If it is unavailable or mismatched, a replay cannot establish a proof.

## Read-only catalog checks

The demonstration runs locally without credentials. **Browse Whop** requests one page of [public products](https://docs.whop.com/api-reference/products/list-products). Select an experience list to suggest benefits, then review the mapping before replay. The account history is synthetic. No write operations are implemented.

Run `npm run verify:public` separately to compare a live product response with the fields rendered in Chrome. It stores only counts, file digests, revision, version and timing in ignored local evidence. An outage leaves the live check outstanding. Deterministic tests use synthetic responses.

Optional server environment variables are read at process startup. For **My catalog**, set `WHOP_CATALOG_KEY` and `WHOP_CATALOG_ACCOUNT_ID` for an authorized read-only account. For [sandbox](https://whop.com/blog/whop-sandbox/) [membership reads](https://docs.whop.com/api-reference/memberships/list-memberships), set separate `WHOP_SANDBOX_KEY` and `WHOP_SANDBOX_ACCOUNT_ID`. Never put keys in client variables or source files. The adapter requests version `2026-12-09-3` and returns only selected presentation fields. It does not use sandbox identities as replay subjects.
