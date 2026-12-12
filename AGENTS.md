# Asterisk development workflow

Read PROGRESS.md, docs/PLAN.md and docs/VALIDATION.md before continuing. Inspect the working tree and remote branches first. Preserve unrelated edits.

## GitHub checkpoints

1. Work on develop. After each complete feature, run its relevant checks, review the staged changes for private data, commit the feature and push develop to origin immediately. Do not batch finished features until the end of the run.
2. At each milestone, run the applicable regression and promotion gates in docs/VALIDATION.md. Update PROGRESS.md with tested behavior, test results, known limitations and the next step. Commit and push this checkpoint to develop.
3. Promote a passing checkpoint to main by fast-forward only. Tag the same commit m01 through m14 as appropriate. Push main and the new tag, verify remote refs against local hashes and return to develop. Never force push, reuse tags or overwrite divergent changes.
4. Announce each published milestone with a commit link, test results, and one action to try. If a push fails, preserve the local commit, report the outstanding sync and retry before the next promotion. Never mark an unverified push as published.
5. Keep the last good preview running on failure. Check local feedback before each promotion. Fix blocking regressions first and continue independent work when a dependency is unavailable.

Keep credentials, real catalog exports, customer data, screenshots of private accounts, local feedback and private sponsor materials out of Git. Use explicit file staging. Do not make paid calls, change production accounts, deploy publicly or submit the project.
