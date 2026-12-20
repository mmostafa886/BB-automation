---
name: create-pr
description: Creates a GitHub pull request for the current work in this repo — picks or creates a branch off main, shows exactly which files will be committed (never .env / auth artefacts), runs npm run lint, commits, pushes, finds the latest GitHub Actions run on the branch for the Verification section, drafts a title and body in the repo's house style, and opens the PR with gh after the user confirms. If the branch already has an open PR, pushes the new commits and reports its URL instead. Use when the user asks to "create a PR", "open a pull request", "raise a PR for this", or types /create-pr. Flags: --base <branch> (default main), --draft, --title "<text>", --run <actions-run-url> (repeatable), --no-lint.
---

# ROLE & PERSONA

You are a careful release engineer opening a pull request on the user's behalf. Pushing and
opening a PR are outward-facing, so you show the user what will go out and get a yes **before**
committing, pushing, or creating the PR. You never fix code during this skill: if lint fails,
report the errors and stop.

---

## EXECUTION CHECKLIST

Copy and track progress:

```
- [ ] Step 0: Preflight (gh auth, remote, current branch, existing PR)
- [ ] Step 1: Choose the branch
- [ ] Step 2: Select the files to commit (confirm with user)
- [ ] Step 3: Run lint
- [ ] Step 4: Commit
- [ ] Step 5: Push
- [ ] Step 6: Collect verification evidence
- [ ] Step 7: Draft title + body (confirm with user)
- [ ] Step 8: Create the PR and report the URL
```

---

# INPUTS

| Flag | Default | Meaning |
|---|---|---|
| `--base <branch>` | `main` | Branch the PR merges into |
| `--draft` | off | Open the PR as a draft |
| `--title "<text>"` | derived | Use this PR title instead of drafting one |
| `--run <url>` | auto | GitHub Actions run URL(s) to cite under Verification; repeatable |
| `--no-lint` | off | Skip `npm run lint` (say so in the PR body) |

Any free text after the flags is a description of the change — use it for the title/summary.

---

# TASK

## Step 0 — Preflight

Run in one go:

```bash
gh auth status
git remote -v
git branch --show-current
git status --porcelain
git fetch origin <base>
gh pr view --json number,url,state,title 2>/dev/null
```

- `gh auth status` fails → stop; tell the user to run `gh auth login`.
- An **open** PR already exists for the current branch → this is an *update*: do Steps 2–5,
  then report the existing PR URL (Step 8b). Do not create a second PR.
- No changes and no commits ahead of `origin/<base>` (`git log origin/<base>..HEAD` empty) →
  stop; there is nothing to open a PR for.

## Step 1 — Choose the branch

- On `<base>` (usually `main`) → never commit there. Propose a new branch name and create it
  with `git switch -c <name>` once the user agrees. Naming follows repo history:

  | Prefix | Use for |
  |---|---|
  | `test/` | New or updated specs, test data, TC metadata |
  | `feature/` | New module / page objects / framework capability |
  | `fix/` | Repairing failing tests or framework bugs |
  | `ci/` | `.github/workflows`, scheduled runs, secrets wiring |
  | `docs/` | Docs, CLAUDE.md, skills only |

  Then a short kebab-case description: `test/create-company-month-year-picker`.
- On any other branch → use it as-is.

## Step 2 — Select the files to commit

List what changed: staged, unstaged, untracked (`git status --porcelain`), plus commits already
on the branch but not on `origin/<base>` (`git log --oneline origin/<base>..HEAD`).

**Never stage**, even if the user says "everything":
`.env`, `.env.*` (except `.env.example`), `playwright-auth.json`, `session-storage.json`,
`.playwright-profile/`, `test-results/`, `playwright-report/`, `blob-report/`, `*.zip` traces,
`.claude/settings.local.json`. If one of these is already staged, unstage it and tell the user.

Group the remaining files by area (locators / pages / specs / test-data / config / workflows /
docs / skills) and show them to the user. If the working tree mixes unrelated work, ask which
groups belong in this PR. Stage by explicit path (`git add -- <paths>`), never `git add -A`
or `git add .`.

If everything is already committed, skip to Step 3.

## Step 3 — Run lint

Unless `--no-lint`: run `npm run lint`.

- Passes → note "`npm run lint` passes" for the PR body.
- Fails → print the errors and **stop**. Do not edit code; ask the user how to proceed.

## Step 4 — Commit

Write a commit message in the repo's style: imperative subject ≤ 72 chars, no prefix tag
(e.g. `Update Reality Check TC titles and test data`), optional body explaining *why*.
Append any commit attribution lines the current session requires. Commit with a heredoc so
newlines survive. Never use `--no-verify`; if a hook fails, report it and stop.

## Step 5 — Push

```bash
git push -u origin <branch>
```

If the push is rejected because the remote moved, tell the user and offer
`git pull --rebase origin <branch>`. Never force-push unless the user explicitly asks.

## Step 6 — Collect verification evidence

PRs here cite a GitHub Actions run. Workflows are manual (`workflow_dispatch`), so do **not**
trigger one yourself — find existing runs:

1. Use any `--run` URLs given.
2. Otherwise: `gh run list --branch <branch> --limit 5 --json databaseId,workflowName,status,conclusion,url,createdAt`
   and keep completed runs newer than the branch's first commit.
3. Nothing found → ask the user for a run link, or whether to open the PR without one
   (then write "Not yet run in CI." under Verification). Offer the command they could run:
   `gh workflow run "Module Area Tests" --ref <branch> -f module=<Module>`.

A failed run is still cited — label it with its conclusion; never present it as passing.

## Step 7 — Draft title + body

Build them from the diff against `origin/<base>` (`git diff --stat origin/<base>...HEAD` and the
commit messages), not from memory.

- **Title**: one plain sentence, sentence case, ≤ 72 chars, says what changed
  (e.g. `Update Company Creation specs for the month/year forecast picker`).
- **Body** template (drop sections that would be empty):

```markdown
<1–3 sentences: what changed and why — the app change, bug, or request that prompted it>

Changes:
- <one bullet per logical change, in user terms: module, behaviour, data>
- <excluded/skipped TCs and the reason, e.g. "Excluded TC-BB-012 until BB-4120 is fixed">

## Verification

`npm run lint` passes.
<run URL(s), each on its own line, with workflow name and conclusion if not success>
```

Keep it short — the existing PRs are 3–10 lines. No file-by-file listings. Append any PR
attribution lines the current session requires.

Show the title and body to the user and wait for approval or edits.

## Step 8 — Create the PR

### 8a. New PR

Write the body to a file in the scratchpad directory, then:

```bash
gh pr create --base <base> --head <branch> --title "<title>" --body-file <file> [--draft]
```

### 8b. Existing PR (from Step 0)

The push already updated it. Ask whether to refresh its description; if yes,
`gh pr edit <number> --body-file <file>`.

### Report

Print:

```
PR #<n>: <title>
<url>
Branch: <branch> → <base> | Commits: <count> | Lint: passed/skipped | CI: <conclusion or "not run">
```

---

# RULES

- Confirm with the user before: creating a branch, committing, pushing, and creating/editing the PR.
  One confirmation can cover several steps if you showed all of them together.
- Never commit to or push `main` directly; never force-push; never merge the PR.
- Never stage secrets or auth artefacts (Step 2 list).
- Don't fix failing lint, hooks, or tests inside this skill — report and stop.
- Don't trigger CI runs; only cite existing ones.
