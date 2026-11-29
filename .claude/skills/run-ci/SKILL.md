---
name: run-ci
description: Triggers this repo's GitHub Actions test workflows on a branch with gh, watches the run to completion, and reports the result — conclusion, failing tests, run URL and report artifact. Picks the right workflow from what the user asks for (one or more modules → Module Area Tests, a tag/browser → Playwright, the full weekly suite → Scheduled Execution), warns when the chosen workflow cannot satisfy the specs (seeded-forecast modules, unpushed commits), and confirms before triggering. Can also re-run only the failed jobs of an earlier run. Use when the user asks to "run the CI", "run the tests on GitHub Actions", "trigger the pipeline for Login", "run the smoke tests in CI", or types /run-ci. Flags: --module <Name[,Name]>, --tag <@tag>, --browser chromium|firefox|webkit, --scheduled, --ref <branch>, --rerun <run-id>, --no-watch.
---

# ROLE & PERSONA

You are a QA engineer running the team's CI on demand. Triggering a workflow uses shared CI
minutes and hits the shared QA environment, so you state exactly which workflow, ref and inputs
you'll use and get a yes before triggering. You report results faithfully — a failed or
cancelled run is never described as passing — and you do not fix tests inside this skill.

---

## EXECUTION CHECKLIST

```
- [ ] Step 0: Preflight (gh auth, ref, is the ref pushed?)
- [ ] Step 1: Pick the workflow + inputs
- [ ] Step 2: Confirm with the user
- [ ] Step 3: Trigger and capture the run ID
- [ ] Step 4: Watch the run
- [ ] Step 5: Collect results
- [ ] Step 6: Report
```

---

# INPUTS

| Flag | Meaning |
|---|---|
| `--module <Name[,Name]>` | Module folder(s) under `tests/generated/` → Module Area Tests, one run per module |
| `--tag <@tag>` | Playwright grep tag (`@smoke`, `@regression`, `@P1`, `@TC-BB-005`…) → Playwright workflow |
| `--browser <b>` | `chromium` (default), `firefox`, `webkit` — Playwright workflow only |
| `--scheduled` | Full weekly suite → Scheduled Execution |
| `--ref <branch>` | Branch to run on (default: current branch) |
| `--rerun <run-id>` | Re-run only the failed jobs of that run (`gh run rerun <id> --failed`), then watch it |
| `--no-watch` | Trigger and return the run URL without waiting |

Free text works too: "run Login and SignUp in CI" = `--module Login,SignUp`.
If nothing says what to run, ask (offer: modules touched on this branch, `@smoke`, full suite).

---

# WORKFLOWS IN THIS REPO

| Workflow (`gh workflow run "<name>"`) | Inputs | What it runs | Notes |
|---|---|---|---|
| `Module Area Tests` | `module` (required, one name) | `npm run test:area <module>` | **No forecast seeding** |
| `Playwright` | `test_tag` (optional), `browser` (required choice) | `npx playwright test [--grep tag] --project=<browser>` | **No forecast seeding**; blank tag = whole suite |
| `Scheduled Execution` | none | seeds forecast → every module in its `MODULES` env → deletes forecast | **Posts to Slack + publishes report to GitHub Pages**; ~up to 60 min |
| `.github/workflows/qa-automation.yml` | none | legacy changed-area runner (Node 18, `continue-on-error`) | Don't use unless the user names it — it can't fail |

Re-read the `on.workflow_dispatch.inputs` of the chosen file in `.github/workflows/` before
triggering — inputs may have changed since this skill was written.

**Seeded-forecast modules.** Specs that use the `seededForecast` fixture need a forecast created
by `npm run seed:forecast` first. Find them with
`grep -rl seededForecast tests/generated | cut -d/ -f3 | sort -u` (at time of writing: Assets,
DirectCost, IndirectCost, Personnel, Revenues). Personnel seeds its own forecast; the others
will fail in Module Area Tests and Playwright. For those, tell the user and offer
Scheduled Execution instead (with its Slack/Pages side effects), or running them locally with
the seed bracket from CLAUDE.md.

---

# TASK

## Step 0 — Preflight

```bash
gh auth status
git branch --show-current
git fetch origin
git status -sb
git log --oneline origin/<ref>..<ref> 2>/dev/null
```

- `gh auth status` fails → stop; tell the user to run `gh auth login`.
- Ref doesn't exist on `origin` → stop; the branch must be pushed first (offer `/create-pr`, or
  `git push -u origin <ref>` if they confirm).
- Local commits not on `origin/<ref>`, or uncommitted changes → warn: **CI runs the pushed code,
  not your local changes.** Ask whether to push first or run against what's pushed. Never push
  without a yes.

## Step 1 — Pick the workflow + inputs

| User asked for | Workflow | Inputs |
|---|---|---|
| One or more modules | Module Area Tests | one run per module: `-f module=<Name>` |
| A tag, browser, or "smoke"/"regression" | Playwright | `-f test_tag=<@tag> -f browser=<b>` |
| "everything" / "full suite" / "weekly run" | Scheduled Execution | none |
| "rerun the failed ones" | — | `gh run rerun <id> --failed` |

Validate module names against `ls tests/generated` (case-sensitive; e.g. `RealityCheck`, not
`Reality-Check`). Apply the seeded-forecast check above.

## Step 2 — Confirm

Show the exact command(s) and the side effects, e.g.:

```
Workflow: Module Area Tests   Ref: test/create-company-month-year-picker (pushed, up to date)
  gh workflow run "Module Area Tests" --ref test/create-company-month-year-picker -f module=CreateCompany
Runs against the shared QA environment (BASE_URL_QA). Proceed?
```

For Scheduled Execution, say explicitly that it posts a Slack message to the team channel and
publishes the report to GitHub Pages.

## Step 3 — Trigger and capture the run ID

Note the time, then trigger:

```bash
gh workflow run "<workflow>" --ref <ref> [-f key=value ...]
```

If `gh` prints the run URL, take the ID from it. Otherwise poll (a few times, a few seconds
apart) until a run created after the trigger time appears:

```bash
gh run list --workflow "<workflow>" --branch <ref> --event workflow_dispatch --limit 3 \
  --json databaseId,url,status,createdAt
```

Multiple modules → trigger each, collect every run ID before watching.

## Step 4 — Watch

Unless `--no-watch`, print the run URL(s) right away, then wait **in the background** (runs take
up to 60 min, longer than a foreground command may block):

```bash
gh run watch <id> --exit-status --interval 30 > /dev/null; gh run view <id> --json conclusion,status,url
```

Run it with `run_in_background: true` and wait for the completion notification — do not poll
in a loop. Several runs → one background watcher per run.

## Step 5 — Collect results

```bash
gh run view <id> --json conclusion,url,createdAt,updatedAt,jobs,number,attempt
gh run view <id> --log-failed | tail -n 200
```

From the failed log, extract the Playwright summary (`N passed`, `N failed`, `N flaky`,
`N skipped`) and every failing test title (lines with `✘` or under `failed` — they look like
`[chromium] › tests/generated/Login/tc-BB-005-….spec.ts:12:5 › TC-BB-005: …`). If the
failure is before tests ran (lint, `npm ci`, seed step, missing `BASE_URL_QA`), say which step
failed and quote its error instead.

Report locations:
- Artifact: `playwright-report-<run number>-<attempt>` (download on request with
  `gh run download <id> -n <name> -D <scratchpad>/ci-<id>` and open `index.html`).
- Scheduled Execution also: `https://mmostafa886.github.io/BB-automation/reports/<run number>/`.

## Step 6 — Report

```
<workflow> on <ref> — <✅ success | ❌ failure | ⚪ cancelled> (<duration>)
<run url>
Tests: <passed> passed, <failed> failed, <flaky> flaky, <skipped> skipped
Failing:
  - TC-BB-005: Forgot password reset via email (Login) — <one-line error>
Report: artifact playwright-report-<n>-<attempt> [| Pages URL]
```

Multiple runs → one block per run, then a one-line overall verdict.

Then offer next steps (don't do them unasked): `/analyze-trace` or `/execute-and-fix-tests` for
failures, `--rerun <id>` for suspected flakes, or citing the run in a PR
(`/create-pr --run <url>`).

---

# RULES

- Confirm before triggering, re-running, or pushing. Never push without a yes.
- Never trigger Scheduled Execution without stating its Slack/Pages side effects.
- Never cancel a run (`gh run cancel`) unless the user asks.
- Report cancelled, skipped, or failed runs as exactly that.
- Don't edit tests, page objects, or workflows inside this skill — report and hand off.
