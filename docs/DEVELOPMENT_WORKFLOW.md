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
| Frontend and backend | Browser tests | `pnpm --filter @business-platform/web test:e2e` |
| Backend | Tests | `cd apps/api && uv run pytest` |
| Backend | Lint | `cd apps/api && uv run ruff check .` |
| Backend | Formatting | `cd apps/api && uv run ruff format --check .` |
| Whitespace | No whitespace errors in the change | `git diff --check` |

Rules:
- New backend behaviour comes with pytest tests. New or changed user flows come with Playwright browser tests in `apps/web/e2e` (D-023).
- Don't skip, disable or loosen a failing check to make it pass. Report it instead.
- When a test guards against a bug, check that it fails without the fix.
- Report failures with their output.

## Continuous integration (CI)

[`.github/workflows/ci.yml`](../.github/workflows/ci.yml) runs on every push to `main` and every pull request. It runs three jobs in parallel:

| Job | Steps |
|---|---|
| Frontend | `pnpm install --frozen-lockfile` → lint → typecheck → build |
| Browser tests | both installs → download Chromium → `test:e2e` (15-minute limit) |
| Backend | `uv sync --locked` → pytest → `ruff check` → `ruff format --check` |

- Both install steps fail if a lockfile is out of date. Always commit `pnpm-lock.yaml` and `apps/api/uv.lock` with the dependency change that produced them.
- Run the checks locally before asking for approval to commit. CI is a safety net, not a replacement.
- On a PR, check the result with `gh pr checks <number>`. After a merge, check `main` with `gh run list --branch main --limit 1`. A red run on `main` is fixed before any new task starts.
- Changing the workflow (new jobs, new actions, different versions) is a tooling decision and needs approval.

## Code review requirements

- Review the full diff before asking for approval to commit, including new files: `git add -N <path>` makes them show up in `git diff`.
- Look for: correctness, scope creep, secrets or `.env` contents, changes to dependencies or lockfiles, and changes that contradict [ARCHITECTURE.md](ARCHITECTURE.md) or [DECISIONS.md](DECISIONS.md).
- Any dependency or lockfile change has to be called out by name, even when it is expected.
- Generated files (for example `apps/web/AGENTS.md`, written by `next dev`) are identified as generated.

## Branches, pull requests and approval

All changes reach `main` through a pull request (PR). Nobody pushes to `main` directly.

1. **Branch.** Start each task from an up-to-date `main` (`git switch main && git pull`) on a new branch named `<type>/<short-description>`, for example `feat/supabase-setup`, `docs/pr-workflow` or `ci/cache-fix`. The type matches the commit type.
2. **Approval 1: commit, push and open the PR.** When the work and its checks are done, report and ask. Once approved, commit, push the branch and open a PR with `gh pr create`. The PR description holds the task report: summary, files, checks, assumptions.
3. **CI.** Wait for all three CI jobs on the PR (`gh pr checks <number> --watch`). If they fail, fix them on the same branch. Each fix commit also needs approval.
4. **Approval 2: merge.** Merging is a separate approval. Approving step 2 never covers the merge. Once approved, squash-merge so each task becomes one commit on `main`: `gh pr merge <number> --squash --delete-branch`.
5. **Sync.** `git switch main && git pull`, then confirm that CI passed on `main`.

Rules:
- **Never commit, push, open a PR or merge without explicit approval** for that specific step. Approval for one doesn't carry over to the next.
- Branch protection on `main` requires all three CI jobs (Frontend, Browser tests, Backend) to pass and the branch to be up to date with `main` before merging. It also blocks force pushes and deleting `main`.
- If `main` has moved on since the branch was created, update the branch (`git merge main` or rebase before the first push) and let CI run again.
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
