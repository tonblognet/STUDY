---
name: postupai-delivery
description: Deliver a Postupai change from start to finish on the single main branch in D:\STUDY - scope, implementation, the seven checks, browser verification and the state document. Use for any feature, fix, redesign or data task in this repository.
---

# Deliver a Postupai change

1. Confirm the place: the folder is `D:\STUDY` and `git status --short --branch` shows `main`. Do not create a branch or a worktree unless the owner asks for one in this conversation. If you are somewhere else, stop and tell the owner.
2. Read `AGENTS.md` and `docs/STATE.md` completely. `docs/STATE.md` is the only description of the current state; there are no handoff files.
3. Restate the outcome and what is explicitly out of scope. Do not mix unrelated work into the change.
4. Inspect the affected code and tests before editing. Read the repository's Next.js guide before Next.js changes.
5. Implement the smallest cohesive change. Leave other people's uncommitted work alone and show it to the owner.
6. Add or update tests when behavior changes.
7. Run the seven checks from `AGENTS.md` (`pwsh -File tmp/gates.ps1`). For UI work also use `$postupai-ui-verification`; for admissions data use `$postupai-data-integrity`.
8. Review the complete diff for secrets, scope creep, generated artifacts, migrations and user-visible regressions.
9. Commit to `main` in small commits with clear messages. Update `docs/STATE.md` in the same commit when numbers, commands, known gaps or next steps change.
10. Report plainly what was done, what was verified and what was not.

If a required check fails, fix it or report a genuine blocker. Never call the work complete on partial checks.
