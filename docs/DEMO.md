# Asterisk · three-minute pitch

Asterisk helps a creator test a rule before it takes away something a customer paid for.

Use the checked local build. Open a fresh tab at [the preview](http://127.0.0.1:4173/), set browser zoom to 100% and keep the window at 1280×720 or larger for a projector. No sign-in, external catalog or model is needed. Use synthetic examples only.

## Run of show

| Time | On screen | What to say |
| --- | --- | --- |
| 0:00–0:20 | Point to the two purchase cards. | “A student bought a course for life. Later they subscribed to Pro, which includes that same course and chat. When Pro ends, what do they get to keep?” |
| 0:20–0:40 | Select the proposed rule and type the line below. Choose **Review rule**. | “Both sentences sound reasonable. One says to remove Pro benefits. The other protects purchases made separately. Let’s find a case where the rules collide.” |
| 0:40–0:55 | Point out **At expiry**, **Lifetime grants** and **Pro grants**. Choose **Confirm and replay**. | “The creator checks the action and what each purchase unlocks. Asterisk uses those facts to look for a counterexample.” |
| 0:55–1:15 | Choose **Next step** twice. Pause on **Stop Pro renewal**. Advance once more. | “Turning renewal off leaves paid access intact. At expiry, this rule removes the course everywhere. The student still owns it. That red line is the broken promise.” |
| 1:15–1:35 | Choose **Repair rule**. Point to the active Lifetime row and the ended Pro rows. | “Change just the removal action. Remove the grants that came from Pro. On the same purchases, chat ends and the course stays.” |
| 1:35–1:55 | Open **View proof**, then close it with Escape. | “Lean proves that removing one membership preserves benefits supported by another. Repeating removal has the same effect. The proof assumes the purchase mappings and expiry event are right. It does not certify live billing or our interpretation of English.” |
| 1:55–2:25 | Choose **Examples**, then **Graduation plan**. Check **Foundations**. | “The same question about a hidden condition shows up in scheduling. A fall prerequisite and a spring-only capstone push a May 2027 target to spring 2028. With the prerequisite complete, spring 2027 works. This result comes from an exact schedule search.” |
| 2:25–2:45 | Choose **Undo** to show the dependency again. Return to **Examples**. | “We’d start with creators who sell overlapping bundles. Our proposed subscription would let a creator save policies and rerun their checks whenever their catalog changes. That’s the business model we want to test.” |
| 2:45–3:00 | Return to **Membership access**. | “Before you publish a rule, see who it affects, what breaks, and which change protects the promise.” |

Type this in **Proposed rule** or keep the prefilled example if time is tight.

> When Pro expires, remove all Pro benefits. Keep lifetime access.

## Presenter checks

- Confirm the displayed revision and connection under **Preview version**. Use a new tab to start fresh.
- **See evidence** explains the event under review. On an event, use arrow keys to step in either direction. Home and End jump to the first and last events.
- **Undo repair** returns to the same failure. **Edit rule** clears the previous result. A different plan needs a new mapping check.
- The focused question is built in. One expiry rule and the facts about the purchases are sufficient for this demo. Unsupported conditions require clarification.
- The case is hypothetical. It does not describe a defect in Whop. Public catalog reads are optional. The other examples use local rules and data.

## Fallbacks

- With no external connection, keep the local Node preview and the pinned Lean runtime running. Skip **Browse Whop**. If already open, choose **Continue locally**.
- If the proof is unavailable, the interface shows **Possible**. Say “The sample replay now works. The machine-checked result is unavailable in this session.” Omit the proof claim until the matching binary is restored and checked.
- If a typed clause is blocked, revise it openly or use **Reset**. Do not silently drop a condition and present the outcome as if it were checked.
- If the current build fails, follow the local rollback steps in the [README](../README.md). Open a new tab after changing the default. Keep the verified release on disk.
