# Development Workflow

How work gets done in this repository. It applies to every contributor, human or AI assistant. AI assistants also get a short version in the root [CLAUDE.md](../CLAUDE.md).

## Before starting

1. Read [CURRENT_TASK.md](CURRENT_TASK.md) to see what is approved to work on right now.
2. Read [ARCHITECTURE.md](ARCHITECTURE.md) and [DECISIONS.md](DECISIONS.md) for the constraints.
3. Run `git status` and `git log --oneline -5` to confirm the repository matches what the docs describe. If they disagree, stop and report it. Don't guess which one is right.

## Task implementation protocol

1. **One task at a time.** Work only on the task that [CURRENT_TASK.md](CURRENT_TASK.md) names as approved. Don't start the next task, even if it looks obvious, until it is explicitly approved.
2. **Stay in scope.** Make only the changes the task needs. Unrelated fixes or improvements you notice are reported, not made.
3. **Check versions before writing code.** Use the versions installed in the repository, not remembered defaults. For example, `apps/web/AGENTS.md` notes that Next.js 16 differs from older versions, and its bundled docs live in `node_modules/next/dist/docs/`.
4. **Don't invent requirements.** If something is not specified, pick the simplest option that keeps future choices open and record it as an assumption, or ask.
5. **Update documentation** in the same change when the work makes any doc out of date: the root README, `CURRENT_TASK.md`, `ROADMAP.md` or `DECISIONS.md`.
6. **Report when done.** List the files changed, the commands run and their results, any assumptions, and anything left unverified.

## Testing requirements

A task is not finished until its checks pass, and the report says which checks ran.

| Area | Required checks | Command (from repo root) |
|---|---|---|
| Frontend | Lint | `pnpm --filter @business-platform/web lint` |
| Frontend | Typecheck | `pnpm --filter @business-platform/web typecheck` |
| Frontend | Production build | `pnpm --filter @business-platform/web build` |
| Backend | Tests | `cd apps/api && uv run pytest` |
| Backend | Lint | `cd apps/api && uv run ruff check .` |
| Backend | Formatting | `cd apps/api && uv run ruff format --check .` |
| Whitespace | No whitespace errors in the change | `git diff --check` |

Rules:
- New backend behaviour comes with pytest tests. The frontend has no test framework yet, and adding one needs approval.
- Don't skip, disable or loosen a failing check to make it pass. Report it instead.
- Report failures with their output.

## Continuous integration (CI)

[`.github/workflows/ci.yml`](../.github/workflows/ci.yml) runs on every push to `main` and every pull request. It runs two jobs in parallel:

| Job | Steps |
|---|---|
| Frontend | `pnpm install --frozen-lockfile` → lint → typecheck → build |
| Backend | `uv sync --locked` → pytest → `ruff check` → `ruff format --check` |

- Both install steps fail if a lockfile is out of date. Always commit `pnpm-lock.yaml` and `apps/api/uv.lock` with the dependency change that produced them.
- Run the checks locally before asking for approval to commit. CI is a safety net, not a replacement.
- After a push, check the result (`gh run list --limit 1`, then `gh run view <id>`). A red run on `main` is fixed before any new task starts.
- Changing the workflow (new jobs, new actions, different versions) is a tooling decision and needs approval.

## Code review requirements

- Review the full diff before asking for approval to commit, including new files: `git add -N <path>` makes them show up in `git diff`.
- Look for: correctness, scope creep, secrets or `.env` contents, changes to dependencies or lockfiles, and changes that contradict [ARCHITECTURE.md](ARCHITECTURE.md) or [DECISIONS.md](DECISIONS.md).
- Any dependency or lockfile change has to be called out by name, even when it is expected.
- Generated files (for example `apps/web/AGENTS.md`, written by `next dev`) are identified as generated.

## Commit and push approval

- **Never commit or push without explicit approval** for that specific commit or push. Approval for one doesn't carry over to the next.
- Commit on `main` only when told to. Otherwise branch first.
- Commit messages use [Conventional Commits](https://www.conventionalcommits.org/) with a scope where it helps, matching the existing history: `chore: …`, `feat(web): …`.
- Never commit `.env` files, keys or credentials.
- Never force-push, rewrite published history or skip Git hooks without explicit approval.

## No unapproved architectural changes

None of the following may happen without explicit approval, recorded in [DECISIONS.md](DECISIONS.md):

- Adding, removing or replacing a framework, service, database or major library
- Adding or upgrading dependencies, or changing pinned versions (`packageManager`, `.python-version`, exact pins in `package.json`)
- Changing the monorepo layout or the split between frontend and backend
- Changing how authentication, tenant isolation or secrets work
- Changing the build-script policy in `pnpm-workspace.yaml` (`allowBuilds`)
- Changing deployment targets

If a task seems to need one of these, stop and propose it with the reasoning and alternatives. Don't work around the rule.
