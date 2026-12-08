## Outcome

Describe the user-visible or architectural result, not only the files changed.

> Work normally goes straight to `main` (see `AGENTS.md`). A pull request is
> opened only when the owner asked for a separate branch.

## Scope

- In scope:
- Explicitly out of scope:

## Evidence

- [ ] `pnpm format:check`
- [ ] `pnpm lint`
- [ ] `pnpm typecheck`
- [ ] `pnpm test`
- [ ] `pnpm build`
- [ ] `pnpm test:integration`
- [ ] `pnpm security:audit`
- [ ] `node scripts/check-ui-classes.mjs` for UI changes
- [ ] Phone (375 px) and desktop verified in a browser where applicable
- Routes or commands checked:

## Data and security

- [ ] New admissions facts have official-source URLs and review dates
- [ ] Unknown values remain unknown instead of being inferred
- [ ] No secrets, personal agent state, or environment files are included
- [ ] Authentication, authorization, validation, and logs were reviewed where applicable

## State

- [ ] `docs/STATE.md` updated if numbers, commands, known gaps or next steps changed
- Known limitations:
