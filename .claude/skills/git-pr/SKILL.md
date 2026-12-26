---
name: github-pr
description: GitHub branch, commit, push, and pull request workflow where the USER reviews and merges the PR on GitHub, then Claude syncs main and cleans up. Use this skill whenever the user wants to push changes through a feature branch and PR, says "create a branch and PR", "push my changes for review", "commit, push and open a PR", or says their PR is merged and asks to pull main and clean up. Do NOT use for simple pushes straight to the current branch, for local-only commits, or for read-only git status/log inspection.
---

# GitHub PR Workflow (review-gated)

Ship local changes on a separate branch, open a pull request, then **stop and wait for the user to review and merge it on GitHub**. Only after the user confirms the merge, sync the base branch and clean up.

The workflow has two phases with a hard pause between them:

- **Phase 1 (Steps 1-4):** sync, branch, commit, push, open PR. Then STOP.
- **Phase 2 (Steps 5-6):** runs only after the user says the PR is merged.

Never merge the PR yourself. Never run `gh pr merge` or call a merge API/MCP tool, even if checks are green.

## Tooling priority

Prefer non-interactive tools:
1. `gh` CLI (if installed and `gh auth status` succeeds).
2. Bundled script `scripts/github_pr.py` in this skill's folder, if it exists (uses `GITHUB_TOKEN`/`GH_TOKEN`). Check that the file exists before relying on it.
3. GitHub MCP tools. If a write tool returns an interactive confirmation form, fall back to `gh` or the script.

Never print, echo, or commit tokens or credentials. Never use `--force` or `--no-verify`.

---

## Phase 1: Branch, commit, push, open PR

### 1. Inspect state and sync the base branch

```powershell
git status -sb
git branch --show-current
git fetch origin --prune
```

Determine `<base>` once and use it everywhere below (usually `main`). Try `git symbolic-ref refs/remotes/origin/HEAD`; if that fails, use `git remote show origin` and read "HEAD branch".

- **No uncommitted changes and nothing ahead of `origin/<base>`:** tell the user there is nothing to ship and stop.
- **On `<base>`:**
  - Behind `origin/<base>` and working tree dirty:
    ```powershell
    git stash push -u -m "pre-branch-sync"
    git pull --ff-only origin <base>
    git checkout -b <type>/<short-slug>
    git stash pop
    ```
    If `stash pop` conflicts, stop and report. If `--ff-only` fails (diverged), stop and report.
  - Behind and clean: `git pull --ff-only origin <base>`, then create the branch.
  - Up to date: `git checkout -b <type>/<short-slug>` (local changes carry over).
- **Already on a feature branch:** reuse it unless the user asked for a new one. If `origin/<base>` has new commits, merge it in only if conflict-free (merge, never rebase, so no force push is needed).

**Branch naming:** `<type>/<short-kebab-summary>` using `feat/`, `fix/`, `chore/`, `docs/`, `refactor/`, `test/`.

### 2. Review and commit

```powershell
git status
git diff --stat
```

- **Secret and artifact guard:** inspect the complete staged index and outgoing changes, not just files you choose to stage. Never commit or push `.env*`, credential/token files, `*secret*`, `__pycache__/`, `*.pyc`, or scratch files. Exclude them and tell the user; don't run `git add -A` blindly.
  - Before committing, check `git diff --cached --name-status` to catch any secret, artifact, or unrelated file already in the index; unstage or stop if found.
  - Before pushing, check all outgoing commits (`git diff --name-status origin/<base>...HEAD`, and `git log --stat origin/<base>..HEAD`) to ensure earlier commits do not contain secrets or artifacts. If any are found, stop and report without pushing.
- **Quick verification:** if fast checks exist (tests on affected code, a linter), run them first. If none run, say so in the PR description.
- **Stage and commit** with a Conventional Commit message (use the user's message if given):

```powershell
git add <intended-files>
git commit -m "<type>: <concise summary>"
```

If a pre-commit hook fails, fix the cause or report it. Do not bypass it.

### 3. Push the branch

```powershell
git push -u origin <branch>
```

If the push is rejected or authentication fails, report it and stop.

### 4. Open the pull request, then STOP

First check whether a PR already exists for the branch:

```powershell
gh pr list --head <branch> --json number,url,baseRefName
```

If one exists, reuse it and update `<base>` to its `baseRefName` for cleanup and the final summary (do not keep the origin default branch).

Otherwise keep the origin default branch as `<base>` and create the PR targeting `<base>`. Write the body to a temp file to avoid quoting problems:

```powershell
gh pr create --base <base> --head <branch> --title "<title>" --body-file <path>
```

Script fallback: `python <skill-dir>/scripts/github_pr.py create-pr --head <branch> --base <base> --title "<title>" --body-file <path>`

The body should say what changed and what verification was run.

**Then stop and tell the user:**
- PR number and URL
- Branch name and commit SHA
- Any files intentionally left uncommitted
- "Review and merge the PR on GitHub, then tell me and I'll pull `<base>` and clean up."

Do not poll, do not merge, do not continue. End your turn here.

---

## Phase 2: After the user confirms the merge

Run this only when the user says the PR is merged (or asks you to continue/clean up).

### 5. Verify the PR is actually merged

```powershell
gh pr view <number> --json state,mergedAt,mergeCommit,headRefOid,baseRefName
```

(If you don't have the number, use `gh pr list --head <branch> --state all --json number,state,mergedAt,mergeCommit,headRefOid,baseRefName`.)

Record `<head-sha>` (`headRefOid`) and use `baseRefName` as `<base>`.

- `state` is `MERGED`: continue.
- `OPEN`: tell the user it still shows as open and wait.
- `CLOSED` without merge: tell the user and stop. Do not delete the branch.

### 6. Sync base and clean up

Order matters: pull before deleting, because `git branch -d` checks that `<base>` already contains the branch's commits, and you can't delete the branch you're on.

```powershell
git checkout <base>
if ($LASTEXITCODE -ne 0) { throw "checkout failed" }
git pull --ff-only origin <base>
if ($LASTEXITCODE -ne 0) { throw "pull --ff-only failed" }
git fetch origin --prune
```

Stop before any branch-deletion or synced-base reporting steps if either `git checkout` or `git pull --ff-only` fails.

Before deleting either ref, verify that both the current remote tip and local tip still match `<head-sha>` (the merged PR head):

```powershell
git ls-remote --heads origin <branch>
git rev-parse --verify refs/heads/<branch>   # only if the local branch exists
```

- If the remote ref exists and its SHA differs from `<head-sha>`, **preserve both refs**, tell the user the remote branch has moved or been recreated with unmerged work, and stop.
- If the local branch exists and its SHA differs from `<head-sha>`, **preserve the local branch**, tell the user it has additional commits after the merged PR, and do not delete it.

Delete the remote branch only if it still exists and its SHA equals `<head-sha>`, binding the delete to `<head-sha>` so a concurrent update cannot be removed:

```powershell
git push --force-with-lease=refs/heads/<branch>:<head-sha> origin :refs/heads/<branch>
```

If Git rejects the conditional delete, the remote branch moved after verification; preserve it and report the failure.

Delete the local branch only if it exists and its SHA equals `<head-sha>`:

```powershell
git branch --list <branch>
git branch -d <branch>              # only if the line above printed the branch and tip == <head-sha>
```

Do **not** bypass a refused `git branch -d` with `-D` (even for a squash merge). Report that `-d` refused so the user can verify no unmerged work would be lost and delete it manually if desired.

### 7. Final summary

```powershell
git status -sb
git log -n 3 --oneline
git branch -a
```

Report: branch deleted, PR number and URL, merge commit SHA on `<base>`, and the current state of `<base>`.