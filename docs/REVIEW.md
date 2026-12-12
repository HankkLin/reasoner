# Independent review · December 12, 2026

I started with the M11 build, a fresh Chrome context and typed inputs. The checks below use synthetic purchases and dates. The [regression suite](../tests/m12.test.ts) restarts from new browser contexts and runs alongside the earlier tests.

## Findings

| Reproduction | What went wrong | Fix and check |
| --- | --- | --- |
| Type “When Atlas expires, remove only @ grants.” or refer to “any subscription.” | A placeholder or quantifier could count as a named purchase. | `0eb4d5a` blocks seven unresolved variants before confirmation. |
| Type Café in Lifetime and paste the same word using a combining accent into Atlas. | The same visible benefit was treated as two separate benefits. A loss was missed. | `0eb4d5a` compares human labels in Unicode NFC. Case conflicts and hidden control characters require correction. Chrome found the loss and restored Café while ending Office hours. |
| Set a custom Atlas mapping, replay, then edit the expiry action. | The editor restored the example products. | `675f598` retains the same plan's draft, discards its decision and requires confirmation again. Changing plans displays a sample notice. Reset clears drafts. |
| Open Examples in the middle of a payment edit or an access replay. Choose Back. | The pending input or selected event disappeared. | `675f598` preserves work while browsing the gallery in that tab. Refreshing or switching builds still starts a new session. |
| Open the editor at 1440×815 or 360×740. Use a long plan name and a 64-character benefit at 320px. | The primary action fell below the fold. A short purchase name wrapped onto five lines. | `b8ba5ee` adjusts heading and input spacing and allows the whole benefit to move to the next line. The 320px check also exercises repair. |

## Additional evidence

The deterministic gallery review uses 1,000 generated inputs per example. It calculates shares with integer division, models discount rounding with integer remainders, consumes unique seats, compares month indices and enumerates permissible request dates. Of 5,000 inputs, 1,803 already satisfied the rule. The other 3,197 produced conflicts and every proposed edit resolved the modeled conflict. These comparisons do not establish correctness for unspecified policies.

The visual review included the four required viewports, additional phone and laptop sizes, keyboard focus, intermediate frames in both directions and reduced motion. Automated accessibility checks cover selected pages and dialogs. Assistive technology testing by people remains open.

## Participant and service coverage

These observations come from the development agent. No participant sessions or comprehension results were collected. Public Whop evidence is tracked separately in [Progress](../PROGRESS.md). Authenticated catalog and sandbox reads have fixture coverage only. No live account was modified.
