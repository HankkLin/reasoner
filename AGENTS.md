# Asterisk development workflow

Read PROGRESS.md, docs/PLAN.md and docs/VALIDATION.md before continuing. Inspect the working tree and remote branches first. Preserve unrelated edits.

## Persistent development

When the user starts the full implementation run, treat M1 through M14 as one assignment. Respect narrower requests such as planning or a single fix. For the full run, use the following loop without asking for another prompt between features.

1. Select the earliest unfinished, unblocked milestone. Read its row in docs/PLAN.md and docs/VALIDATION.md. Define the observable failure first and add a regression test that catches it.
2. Implement the behavior, exercise it yourself, inspect the result and fix failures. Use real browser interactions for UI paths. A running server, a rendered screen or green environment tests alone cannot establish product correctness.
3. Run the cumulative checks, record evidence and follow the GitHub checkpoints below. Announce passing milestones as progress updates. Immediately start the next milestone in the same run. User testing and feedback are optional and asynchronous.
4. Revisit blocked checks after each dependency change and before release. Continue independent work on develop, keeping the last good preview. Do not promote a revision that fails a required earlier check. If a blocked check is later fixed, record the actual tested revision without inventing earlier passes.
5. Stop when M14 passes and the release is verified, the user pauses work, or every remaining path needs a genuine external decision or dependency. If interrupted, leave the last tested revision, outstanding checks and exact next action in PROGRESS.md. Never assume a new session starts automatically.

Apply the [OpenAI latest-model guide](https://developers.openai.com/api/docs/guides/latest-model) to Asterisk's workflow. These instructions do not enable persistent mode, select a model or authorize API spending.

- Start each milestone by naming the intended outcome and the checks that establish it. On resume, compare the last checkpoint with the working tree and test results before repeating work.
- Evaluate feedback against the evidence. Reproduce disputed behavior, correct specific mistakes and explain any recommendation that still stands.
- When an approach fails, use the failure to choose another approach within scope. Continue independent tasks during a partial blocker. Report the missing dependency and unverified behavior. Ask before replacing an agreed deliverable. A passing sample replay cannot stand in for a Lean proof or a live integration.
- Give a short opening plan. During active work, share meaningful findings, test results or changes of direction about once a minute. Skip unchanged waiting updates. Let the user test the stable preview while development continues.
- Write user-facing explanations for the person making the decision. Show the rule, the consequence and what can change. Keep internal debugging notes and private account details out of public copy.
- Review animated timelines in motion, including intermediate frames, reverse playback and reduced motion. Keep the highlighted grant connected to the correct event throughout each transition.

## Model and prompt changes

Keep the offline parser and explicit rule confirmation available. If a model change is requested, check the linked guide for current compatibility before changing any settings. For GPT-6.3 Astra migrations, remove Pro mode and replace any saved Ultrafast tier in the same update, following the instructions for the relevant API.

Change one prompt instruction at a time. Preserve required schemas and compare the same representative inputs at matching reasoning settings. Include ambiguous clauses, negation and overlapping purchases. Record regressions and distinguish local test results from model evaluations that were not run.

## GitHub checkpoints

1. Work on develop. After each complete feature, run its relevant checks, review the staged changes for private data, commit the feature and push develop to origin immediately. Do not batch finished features until the end of the run.
2. At each milestone, run the applicable regression and promotion gates in docs/VALIDATION.md. Update PROGRESS.md with tested behavior, test results, known limitations and the next step. Commit and push this checkpoint to develop.
3. Promote a passing checkpoint to main by fast-forward only. Tag the same commit m01 through m14 as appropriate. Push main and the new tag, verify remote refs against local hashes and return to develop. Never force push, reuse tags or overwrite divergent changes.
4. Announce each published milestone with a commit link, test results, and one action to try. If a push fails, preserve the local commit, report the outstanding sync and retry before the next promotion. Never mark an unverified push as published.
5. Keep the last good preview running on failure. Check local feedback before each promotion. Fix blocking regressions first and continue independent work when a dependency is unavailable.

Keep credentials, real catalog exports, customer data, screenshots of private accounts, local feedback and private sponsor materials out of Git. Use explicit file staging. Do not make paid calls, change production accounts, deploy publicly or submit the project.
