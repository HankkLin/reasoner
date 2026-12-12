# How Asterisk checks a rule

You can start with a rule, a question or a policy excerpt. You do not need the full document and a separate question.

Asterisk tests whether a proposed action can break a promise under the facts you confirm. In the membership example the promise is simple. **If a purchase is still active, the customer should keep every benefit it grants.** Asterisk can show a specific sequence that breaks that promise and replay the same sequence with one change.

## Start with the information you have

| Starting point | What to do |
| --- | --- |
| One rule | Enter the expiry action in **Proposed rule**. Confirm what each purchase grants. A typed rule with no purchase lists starts with labeled sample benefits. Replace them with your own facts. |
| One question | Enter “Will I keep access to Office hours when Gold expires?” Choose **Review rule → Add missing details**. Supply the action at expiry and the two lists of benefits. Choose **Add to draft**. A question alone cannot determine the outcome. |
| A policy | Choose **Use a document**. Paste text or open a text file, Markdown file or text PDF. If you already typed a question, **Keep my question** includes it. Choose the relevant paragraphs and any exceptions, then check the selection against the original. |
| No wording yet | Open **What can I enter?** to build a draft from the plan, action and benefits. Review it before running the check. |

The [reader](../client/PolicyText.tsx) extracts text in the browser. It accepts up to 64 KB of text and 200 paragraphs. A text PDF can be up to 4 MB and 20 pages. If a replacement file fails, choose **Restore previous text** and select the paragraphs again.

**Find** searches for words. An empty search looks for possible conditions, and **Review line** jumps to their exact wording. These hints can miss an exception or pick up a clause about a different plan. You decide which terms apply. Changing the selection requires a fresh review.

The selected text and optional question share a 1,200-character limit. The local server gets that selection and question when you choose **Review rule**. The browser keeps the original file and omitted paragraphs out of the request. When the PDF has a complex layout or no readable text, compare it manually and paste the relevant parts. Keep identifying information out.

## Follow a concrete example

Paste these lines together or open [the editable Workshop example](http://127.0.0.1:4173/#practice-01) on a running M15 preview. The example link starts with Workshop as the focus. The question below starts with Office hours to show why the two answers differ.

```text
Lifetime grants: Workshop.
Gold grants: Workshop, Office hours.
When Gold expires, remove all Gold benefits.
Keep lifetime access.
Will I keep access to Office hours when Gold expires?
```

Choose **Review rule**. Open **How this was read** to see which facts came from your text, which were assumed and which you edited. Check the plan, expiry action and lists, then choose **Confirm and replay**. Choose **Next step** three times to reach expiry.

| Event | What the customer is entitled to | What happens under the original rule |
| --- | --- | --- |
| Buy Lifetime | Workshop | Workshop becomes available. |
| Buy Gold | Workshop and Office hours | Two purchases now grant Workshop. |
| Stop Gold renewal | Both benefits until the paid period ends | Nothing is removed yet. |
| Gold expires | Workshop through Lifetime | Both benefits disappear. The loss of Workshop is the conflict. |

Asterisk shows that access to Office hours ends as expected because only Gold granted it. The overall result is still **Conflict**. In **Follow**, switch to Workshop to see what broke. The focus changes the explanation. Asterisk still checks every benefit in the example.

### Why the repair works

A *grant* records a purchase and a benefit together. Just before expiry, there are three grants.

| Purchase | Benefit | Remove by benefit name | Remove by expired purchase |
| --- | --- | --- | --- |
| Lifetime | Workshop | Removed in error | Kept |
| Gold | Workshop | Removed | Removed |
| Gold | Office hours | Removed | Removed |

The original rule removes every grant for a benefit on Gold’s list. **Repair rule** instead removes each grant whose purchase ID is Gold. Workshop remains available through Lifetime. Access to Office hours ends because no other purchase covers it.

**Compare rules** shows both outcomes. **Undo repair** restores the original failure. **Download summary** saves a local comparison using benefit numbers and omits the names and rule text. These controls change only the local example. They never alter a customer account.

## What happens inside the checker

The [browser](../client/api.ts) sends the selected input to a local API or uses the [standalone implementation](../client/portable.ts) inside the tab. Both use the same TypeScript functions to parse wording, analyze facts, try a repair and check purchase combinations.

1. **Read and confirm.** The [local parser](../server/language.ts) recognizes a limited set of phrases, dates, amounts and names. It does not call a language model. A different plan in the question, conflicting expiry actions or a condition such as “unless a refund is pending” can block confirmation. Keep the exception in the text and review it separately. Asterisk cannot establish that an arbitrary document is consistent.
2. **Validate.** A [schema](../server/shared/review.ts) checks the confirmed facts, purchase IDs, plan type and assumptions. A missing list can be supplied during review. Benefit names must match after the checker normalizes spacing and Unicode. It flags some similar spellings and leaves the decision to you.
3. **Search.** The [membership engine](../server/shared/entitlements.ts) tries the shortest sequences first and stops after at most 256 candidates. One surviving purchase is enough to show a loss. For one expiry, each sequence includes the expiring subscription and at most one other purchase. It chooses the history using the broad removal rule, so the repair must work on the same purchases and events.
4. **Compare.** After each event the checker computes which benefits at least one active purchase promises and which benefits the remaining grants actually supply. A benefit in the first set but missing from the second exposes a violation. It uses the same test to compare the original and repaired rules.
5. **Check the evidence.** The [browser](../client/receipts.ts) checks that a returned history and proof details agree with the confirmed scenario. Editing invalidates the old result. The [local server](../server/proof.ts) checks the proof manifest and executable digest, runs the matching Lean program on the grants before expiry and checks its output.

### Check more than one history

From **Compare rules**, choose **Try more purchases**. Add up to six purchases and choose **Check combinations**. Asterisk tries every subset of the other purchases when Gold expires, up to 128 combinations.

For example, add one purchase that grants Office hours and five that each grant something unrelated. Of the 128 possible subsets, 32 include neither Lifetime nor the new Office hours purchase. Those 32 have no overlap with Gold. The other 96 lose at least one benefit under the original rule and none do under the repair. Each subset counts once. These counts do not estimate how often customers are affected.

## What a result means

| Result | Interpretation |
| --- | --- |
| Conflict | A specific loss, incompatible requirement or other violation was found. |
| Possible | The example works under the stated assumptions. A membership repair can show this when the native proof program is unavailable. |
| Verified | The local server ran the matching operation covered by the Lean proofs. |
| Unknown | The inputs or computation were insufficient for a conclusion. Some issues appear earlier as requests for clarification. |

[Lean](../formal/Policy.lean) proves two properties of removing a membership’s grants for one user. A benefit granted by a different membership survives, and repeating the same removal has no further effect. The proof assumes correct purchase IDs, grants and expiry events. It says nothing about the correctness of the original English, real billing, refund eligibility or the completeness of a selected policy.

The standalone HTML file runs all seven checks without a server. A successful repair in that file shows **Possible**. **Verified** requires the matching local service. The server version also offers a read-only Whop catalog import. You review the suggested benefit mappings. The purchase history is synthetic.

## Six other checks

Choose **Examples** to switch checks. Edit the fields or choose **Use a sentence → Review values** and compare the proposed changes before applying them. Drafts stay in the tab when you switch examples. Reset clears one draft and refreshing clears them all. There are also [20 editable practice cases](../README.md#open-a-practice-case).

| Example | How it decides |
| --- | --- |
| Graduation plan | Search up to eight courses over six terms. A prerequisite must be complete in an earlier term. Respect the listed offerings and the course limit. Check the returned schedule a second time. |
| Internship eligibility | Compare the graduation month to an inclusive range and show the distance to the nearest eligible month. |
| Shared payment | Split the bill in whole cents. A remainder or a share above the cap causes a conflict. For example, $198 divided by three is $66 each, which exceeds a $60 cap. |
| Student placements | Give each student a distinct slot. With seven students and five interchangeable slots, two students must wait. |
| Plan renewal | Compute the discounted price in cents, round the final price once and compare it to the proposed renewal charge. |
| Refund window | Compare the inclusive deadlines measured from purchase and delivery. Show a request date that one rule accepts and the other rejects, if one exists. |

In **Graduation plan**, the first offering of Foundations is in fall 2027. The spring-only Capstone must follow it. The earliest completion is spring 2028. Mark Foundations complete and spring 2027 becomes possible. **Compare schedules** tests changes one at a time. **Undo** restores the previous inputs.

The [planner](../server/graduation.ts) remembers results for each term and set of completed courses, skips choices that cannot finish, and separately checks the returned schedule. Missing offering information for an unfinished course gives **Unknown**. The [other five checks](../server/gallery.ts) use local calculations on hypothetical facts. None of these six checks invokes the membership proof.
