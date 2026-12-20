# create-pr

Opens a GitHub pull request for the current work: branch, lint, commit, push, and a PR in the
repo's house style with a Verification section. **It asks before every outward-facing step and
never fixes code.**

## Why

Opening a PR by hand means remembering the same checks every time: don't commit to `main`, don't
stage `.env` or auth files, run lint, find the CI run that proves the change works, and write a
short description in the style the other PRs use. This skill does those steps in order and shows
you what will go out before anything is committed or pushed.

## When to use

- You have changes (or commits) on a branch and want a PR against `main`.
- You're on `main` with uncommitted work and need a branch created first.
- The branch already has an open PR and you want the new commits pushed to it.

## Usage

```
/create-pr
/create-pr Update Reality Check TC titles
/create-pr --draft
/create-pr --base release/1.2 --title "Fix sign-in locators for the inline form"
/create-pr --run https://github.com/<owner>/<repo>/actions/runs/<id>
/create-pr --no-lint
```

| Flag | Default | Meaning |
| --- | --- | --- |
| `--base <branch>` | `main` | Branch the PR merges into |
| `--draft` | off | Open the PR as a draft |
| `--title "<text>"` | drafted | Use this title instead of drafting one |
| `--run <url>` | auto-found | GitHub Actions run(s) to cite under Verification; repeatable |
| `--no-lint` | off | Skip `npm run lint` (the PR body says so) |

Free text after the flags is treated as a description of the change.

## What it does

| Step | Action | Asks first? |
| --- | --- | --- |
| 0 | Preflight: `gh auth`, remote, current branch, existing PR | - |
| 1 | Use the current branch, or create one off `main` (`test/`, `feature/`, `fix/`, `ci/`, `docs/`) | Yes |
| 2 | Group changed files by area and pick what goes in this PR | Yes |
| 3 | Run `npm run lint`, and stop if it fails | - |
| 4 | Commit with an imperative subject ≤ 72 chars | Yes |
| 5 | `git push -u origin <branch>` | Yes |
| 6 | Find the latest completed GitHub Actions run on the branch | - |
| 7 | Draft the title and a short body from the diff | Yes |
| 8 | `gh pr create`, or update the existing PR, then print the URL | Yes |

One confirmation can cover several steps when they're shown together.

## Output

```
PR #<n>: <title>
<url>
Branch: <branch> → main | Commits: <count> | Lint: passed/skipped | CI: <conclusion or "not run">
```

The PR body follows this shape:

```markdown
<1–3 sentences: what changed and why>

Changes:
- <one bullet per logical change>

## Verification

`npm run lint` passes.
<GitHub Actions run URL>
```

## Guardrails

- Never commits to or pushes `main`, never force-pushes, never merges the PR.
- Never stages `.env*` (except `.env.example`), `playwright-auth.json`, `session-storage.json`,
  `.playwright-profile/`, `test-results/`, `playwright-report/`, `blob-report/`, trace zips, or
  `.claude/settings.local.json`. Files are staged by explicit path, never `git add -A`.
- If lint or a commit hook fails, it reports the error and stops. It doesn't fix code.
- It doesn't start CI runs. It only cites existing ones, and a failed run is labelled as failed.
  If none exists, it asks for a link or writes "Not yet run in CI." To get one, use
  [`/run-ci`](../run-ci/SKILL.md).

## Requirements

- GitHub CLI installed and signed in (`gh auth login`).
- An `origin` remote on GitHub.

See [SKILL.md](SKILL.md) for the full step-by-step instructions.
