---
name: git-pr
description: >-
  GitHub branch, commit, push, and pull request workflow where the USER reviews
  and merges the PR on GitHub, then the agent syncs main and cleans up. Use this
  skill whenever the user wants to push changes through a feature branch and PR,
  says "create a branch and PR", "push my changes for review", "commit, push
  and open a PR", or says their PR is merged and asks to pull main and clean up.
  Do NOT use for simple pushes straight to the current branch (use git-push
  instead), for local-only commits, or for read-only git status/log inspection.
---

# GitHub PR Workflow (review-gated)

Ship local changes on a separate branch, open a pull request, then **stop and wait for the user to review and merge it on GitHub**. Only after the user confirms the merge, sync the base branch and clean up.

The workflow has two phases with a hard pause between them:

- **Phase 1 (Steps 1-4):** sync, branch, commit, push, open PR. Then STOP.
- **Phase 2 (Steps 5-7):** runs only after the user says the PR is merged.

Never merge the PR yourself. Never run `gh pr merge` or call a merge API/MCP tool, even if checks are green.

## Tooling priority

Run git and CLI commands using `run_command`. On Windows PowerShell 5.1, use `;` instead of `&&` or `||` for command chaining.

1. `gh` CLI (if installed and `gh auth status` succeeds).
2. GitHub MCP tools, if a GitHub plugin/MCP server is installed and connected.
3. If neither is available or authenticated, complete the push and give the user the branch compare URL to open the PR manually (or ask them to authenticate `gh`).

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

- **Secret and artifact guard:** never stage `.env*`, credential/token files, `*secret*`, `__pycache__/`, `*.pyc`, or scratch files. Exclude them and tell the user; don't run `git add -A` blindly.
- **Quick verification:** if fast project checks exist (e.g. lint, typecheck, or tests on affected code), run them first. If none run, say so in the PR description.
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

First check whether a PR already exists for the branch (`gh pr list --head <branch> --json number,url`); reuse it if so.

Otherwise create it targeting `<base>`. Write the body to a temporary file (e.g. using `write_file`) to avoid shell quoting issues, create the PR, and remove the temp file afterwards:

```powershell
gh pr create --base <base> --head <branch> --title "<title>" --body-file <path>
```

The body should summarize what changed and what verification was run.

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
gh pr view <number> --json state,mergedAt,mergeCommit
```

(If you don't have the number, use `gh pr list --head <branch> --state all --json number,state,mergedAt`.)

- `state` is `MERGED`: continue.
- `OPEN`: tell the user it still shows as open and wait.
- `CLOSED` without merge: tell the user and stop. Do not delete the branch.

### 6. Sync base and clean up

Order matters: pull before deleting, because `git branch -d` checks that `<base>` already contains the branch's commits, and you can't delete the branch you're on.

```powershell
git checkout <base>
git pull --ff-only origin <base>
git fetch origin --prune
```

Delete the remote branch only if it still exists (GitHub's "delete branch" button may have removed it):

```powershell
git ls-remote --heads origin <branch>
git push origin --delete <branch>   # only if the line above printed a ref
```

Delete the local branch only if it exists:

```powershell
git branch --list <branch>
git branch -d <branch>              # only if the line above printed the branch
```

If `-d` refuses (e.g. the PR was squash-merged on GitHub), confirm the PR state is `MERGED` from Step 5, then use `-D`.

### 7. Final summary

```powershell
git status -sb
git log -n 3 --oneline
git branch -a
```

Report: branch deleted, PR number and URL, merge commit SHA on `<base>`, and the current state of `<base>`.
