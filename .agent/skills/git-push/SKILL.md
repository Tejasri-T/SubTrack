---
name: git-push
description: >-
  Push local code changes to GitHub with a simple add, commit, push flow. Use
  this skill whenever the user wants to push code, upload changes to GitHub,
  commit and push, save their work to a repo, or says things like "push this",
  "git push", "commit my changes", or "send this to GitHub", even if they don't
  mention every step. Do NOT use when the user asks for a feature branch or pull
  request (use git-pr instead).
---

# Git Push

A linear flow to get local changes onto GitHub: add, commit, push. Run commands with `run_command` (on Windows PowerShell 5.1, use `;` instead of `&&` or `||` for command chaining). Run each step in order and stop if one fails.

## Steps

1. **Check state**
   Run `git status --short`. If there are no changes, tell the user there is nothing to push and stop.
   Glance at the output for obvious secrets (`.env`, credential/token/key files); if any appear, warn the user and ask before continuing.

2. **Add**
   Run `git add .`

3. **Commit**
   Run `git commit -m "<message>"`
   - Use the message the user gave. If they gave none, write a short, imperative summary of the changes (e.g. `Add login form validation`), based on `git status` / `git diff --cached --stat`.

4. **Push**
   Run `git push`
   - If the branch has no upstream yet, run `git push -u origin <current-branch>` (get the branch with `git branch --show-current`).

5. **Report**
   Tell the user the commit SHA, commit message, branch, and that the push succeeded.

## If something fails

- **Not a git repository:** tell the user and offer to run `git init` and add a remote.
- **Push rejected (remote has new commits):** tell the user and suggest `git pull --rebase`, then push again. Don't force push.
- **Authentication error:** tell the user to check their GitHub login or token; don't try to work around it.

## Notes

- Never use `--force` unless the user explicitly asks.
