---
name: git-push
description: >-
  Push local code changes to GitHub with a simple add, commit, push flow. Use
  this skill whenever the user wants to push code, upload changes to GitHub,
  commit and push, save their work to a repo, or says things like "push this",
  "git push", or "send this to GitHub", even if they don't mention every step.
  For local-only requests like "commit my changes", commit locally and ask
  before pushing. Do NOT use when the user asks for a feature branch or pull
  request (use git-pr instead).
---

# Git Push

A linear flow to get local changes onto GitHub: add, commit, push. Run commands with `run_command` (on Windows PowerShell 5.1, use `;` instead of `&&` or `||` for command chaining). Run each step in order and stop if one fails.

## Steps

1. **Check state**
   Run `git status --short --untracked-files=all` (do not rely on collapsed directory output, which hides files such as `config/.env`).
   - Also inspect the existing index with `git diff --cached --name-status`.
   - If there are no uncommitted changes, check whether the current branch has outgoing commits (`git status -sb` or `git rev-list --count '@{u}..HEAD'`). If it does and the user asked to push, skip to Step 4; otherwise tell the user there is nothing to push and stop.
   - Check both untracked/modified files and already-staged files for secrets (`.env*`, credential/token/key files, `*secret*`); exclude them and warn the user before continuing.

2. **Add**
   Run staging from the repository root (`git rev-parse --show-toplevel`) or use root-relative paths so requested changes outside the current subdirectory are included.
   - Do **not** run `git add .` blindly. Stage only the explicit paths for the requested changes:
     ```powershell
     git add -- <root-relative-path> ...
     ```
   - Before committing, re-run `git diff --cached --name-status` to confirm no unrelated staged changes or secret files are included.

3. **Commit**
   Run `git commit -m "<message>"`
   - Use the message the user gave. If they gave none, write a short, imperative summary of the changes (e.g. `Add login form validation`), based on `git status` / `git diff --cached --stat`.

4. **Push (only when explicitly requested)**
   Do **not** push if the user only asked to commit locally (e.g. "commit my changes"); stop after Step 3 and ask before publishing to GitHub.
   When the user asked to push/upload/publish, run `git push`
   - If the branch has no upstream yet, run `git push -u origin <current-branch>` (get the branch with `git branch --show-current`).

5. **Report**
   Tell the user the commit SHA, commit message, branch, and that the push succeeded.

## If something fails

- **Not a git repository:** tell the user and offer to run `git init` and add a remote.
- **Push rejected (remote has new commits):** tell the user and suggest `git pull --rebase`, then push again. Don't force push.
- **Authentication error:** tell the user to check their GitHub login or token; don't try to work around it.

## Notes

- Never use `--force` unless the user explicitly asks.
