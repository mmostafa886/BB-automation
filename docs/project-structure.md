# Project Structure — What Every Folder Contains & What to Add for a New Test

This document is the **map of the repository**: what each folder holds, why it exists, and — at the
end — a checklist of exactly what you create or edit in each folder when you add a new test case.

> Related docs
> - [`how-to-add-tests-for-a-new-feature.md`](./how-to-add-tests-for-a-new-feature.md) — the same
>   journey told as a hands-on tutorial with full code samples.
> - [`skills-index.md`](./skills-index.md) — the AI skills that can generate most of these files for you.
> - [`self-healing-locators.md`](./self-healing-locators.md) — how the 3-phase healing engine works.

---

## 1. What this repository actually is

Two systems live side by side in one repo:

| System | Lives in | Purpose |
| --- | --- | --- |
| **The test framework** (what you run) | `tests/`, `src/pages/`, `src/locators/`, `src/utils/`, `test-data/`, `playwright.config.ts` | Playwright + TypeScript UI/API tests for `https://stgapp.bznsbuilder.com/` |
| **The generation agent** (what writes tests) | `src/index.ts`, `src/listeners/`, `src/generators/`, `src/orchestrator/`, `src/monitors/`, `src/reporters/`, `.claude/skills/`, `brd/` | AI pipeline: BRD → User Stories → Test Cases → Playwright specs, plus Jira sync |

Most day-to-day work is in the **first** system. The second one only matters when you are generating
tests from a BRD/Jira instead of writing them by hand.

---

## 2. Top-level layout

```
BB-automation-clone/
├── .claude/            AI skills + Claude Code settings   (generation agent)
├── .github/workflows/  CI pipelines (GitHub Actions)
├── brd/                Business Requirements Documents — input to the AI pipeline
├── config/             Module registry & change-area→test mapping
├── docs/               Documentation (this file lives here)
├── logs/               Runtime logs from the agent (git-ignored)
├── src/                All framework + agent source code
├── test-data/          JSON inputs for the specs
├── test-logs/          Per-run logs, assertion failures, failure screenshots (git-ignored)
├── tests/              Fixtures + the actual spec files
├── playwright.config.ts  baseURL, timeouts, reporters, browser projects
├── tsconfig.json       TypeScript config (`npm run lint` = tsc --noEmit)
├── CLAUDE.md           Project rules that Claude Code must follow
└── package.json        npm scripts (see §9)
```

---

## 3. The 4-layer test architecture

This is the single most important rule in the repo. **Never skip or collapse a layer.**

```
   WHAT is tested   →  SPEC          tests/generated/<Module>/tc-*.spec.ts
                                     business steps only — no selectors, no raw Playwright
                              │ calls
   ENTRY POINT      →  POM           src/pages/pom-lazy-self-healing.ts
                                     one registry exposing every page object to specs
                              │ creates
   HOW it is done   →  PAGE OBJECT   src/pages/<page>-page-self-healing.ts
                                     actions + assertions, extends SelfHealingPageBase
                              │ reads
   WHERE it is      →  LOCATORS      src/locators/<page>-page-locators.ts
                                     pure selector data — no logic, no imports but the type
   WITH what values →  TEST DATA     test-data/<Feature>Inputs.json
```

| Layer | Allowed to contain | Never contains |
| --- | --- | --- |
| Locators | selector strings, `metadata` for healing | `page.click`, conditionals, page imports |
| Page object | `test.step`, actions, assertions, dynamic locators | test titles, JSON test-data imports |
| POM | imports, backing fields, lazy getters | any business logic |
| Spec | `pomSelfHealing.<page>.<method>()` calls, JSON data | `page.locator`, `expect(...)`, `test.step` |

---

## 4. Folder-by-folder reference

### `src/locators/` — WHERE the elements are

One file per page: `<page>-page-locators.ts`. Pure data, exported as a `satisfies Record<string, LocatorDefinition>`
object. Each entry pairs a primary `selector` with `metadata` (role, name, placeholder, text, description)
that the self-healing engine uses when the primary selector breaks.

```
assets-page-locators.ts          home-page-locators.ts           reality-check-page-locators.ts
direct-cost-page-locators.ts     indirect-cost-page-locators.ts  revenues-page-locators.ts
financial-dashboard-locators.ts  login-page-locators.ts          signup-page-locators.ts
personnel-page-locators.ts
```

Parameterised/dynamic selectors (e.g. "the row whose text is X") do **not** belong here — build them
in the page object with `this.page.locator(...)`.

### `src/pages/` — HOW the interaction happens

| File | Role |
| --- | --- |
| `self-healing-page-base.ts` | Abstract base. Auto-derives `pageName`, auto-discovers every `SelfHealingLocator` field, produces the per-page healing report. |
| `<page>-page-self-healing.ts` | One class per page. Declares `readonly x: SelfHealingLocator` fields, builds them in the constructor via `SelfHealingLocator.from(...)`, and exposes async action/assertion methods. |
| `pom-lazy-self-healing.ts` | The registry. For each page: an import, a `private _xPage?` field, a lazy `get xPage()`, and an entry in `getHealingReport()`. Pages are constructed on first access only. |

Page methods use the helpers — never raw Playwright:

- `AdvancedActionsHelper` → `goto`, `click`, `clickOption`, `fill`, `clear`, `waitForVisible`, `getText`, `selectOption`
- `AdvancedAssertionsHelper` → `toBeVisible`, `toBeHidden`, `toHaveText`, `toContainText`, `toHaveValue`, `toHaveCount`,
  `toBeEnabled`, `toBeDisabled`, `toHaveAttribute`, `notToHaveAttribute`, `toHaveURL`, `toEqual`, plus soft-assertion variants

### `src/utils/` — the framework engine

| File | What it does |
| --- | --- |
| `self-healing-locator.ts` | The 3-phase locator: **1** primary selector → **2** semantic (role/label/placeholder) → **3** AI via Playwright MCP. Defines `LocatorDefinition` and the `AIHealingProvider` contract. |
| `playwright-mcp-provider.ts` | Phase-3 providers: `PlaywrightMCPHealingProvider` (Claude) and `GeminiMCPHealingProvider`. |
| `advanced-actions-helper.ts` | Logged, screenshot-aware UI actions (includes Radix-UI guards). |
| `advanced-assertions-helper.ts` | Logged assertions, hard + soft, with failure screenshots. |
| `advanced-api-helper.ts` | The same idea for API requests. |
| `step-runner.ts` | Wraps helper calls as Playwright report steps. |
| `Logger.ts`, `tc-generate-logger.ts` | Winston loggers for tests and for the generation agent. |
| `forecast-api-client.ts` | Creates/deletes a forecast (`financial_plans`) over the API — test setup without the UI. |
| `seed-run-context.ts` | File handoff between `seed:forecast`, the test workers, and `seed:forecast:delete`. |
| `db-helper.ts` | Typed, pooled PostgreSQL access (reads `db.env`). |
| `download-helper.ts` | Captures browser downloads (incl. the File System Access API). |
| `random-text-generator.ts`, `generate-random-number.ts` | Collision-free unique test values — use these instead of inline `Math.random()`. |
| `screenshot.css` | Styling injected for report screenshots. |

### `src/scripts/` — CLI entry points

| Script | npm command | Purpose |
| --- | --- | --- |
| `seed-forecast.ts` | `npm run seed:forecast` / `:delete` | Creates/removes the shared forecast used by the `seededForecast` fixture. |
| `run-tests-for-area.ts` | `npm run test:area` | Runs only the tests mapped to changed source areas. |
| `list-modules.ts` | `npm run modules:list` | Prints the modules from `config/testCaseFilter.ts`. |
| `manual-sync.ts` | `npm run sync` | Pulls test cases from Jira. |
| `global-setup.ts` | (wired via `playwright.config.ts` when enabled) | One-time pre-suite setup. |

### `src/` generation-agent folders

| Folder / file | Contents |
| --- | --- |
| `listeners/testPlanListener.ts` | Fetches test cases / detects changes in Jira. |
| `generators/playwrightGenerator.ts` | Turns a test case into a spec file. |
| `generators/mcpSnapshotProvider.ts` | Feeds live ARIA snapshots of the real app into the AI prompt (`APP_IN_OPERATION=true`). |
| `orchestrator/pipelineOrchestrator.ts` | Maintains the generated-test registry and runs the pipeline. |
| `monitors/gitMonitor.ts` | Detects changed areas for `test:area`. |
| `reporters/reportGenerator.ts` | Aggregates run results. |
| `factories/helper-factory.ts` | Central construction of the Actions/Assertions/API helpers. |
| `index.ts`, `executeTests.ts` | `QAAgent` wiring and the CI execution entry point. |

### `tests/`

| Path | Contents |
| --- | --- |
| `tests/fixtures/self-healing-fixture.ts` | **The `test` you import in every UI spec.** Builds `POMLazySelfHealing`, resolves the AI healing provider from `.env`, logs the test outcome + healing summary, and exposes the worker-scoped `seededForecast` fixture. |
| `tests/fixtures/api-test-fixture.ts` | `apiTestFixture` → `{ apiActions, assert }` for API-only specs. |
| `tests/generated/<Module>/tc-*.spec.ts` | The specs, one folder per module: `Assets`, `DirectCost`, `IndirectCost`, `Login`, `Personnel`, `RealityCheck`, `Revenues`, `SignUp`. |

Spec naming: file `tc-<Key>-<kebab-description>.spec.ts`, title `TC-<Key>: <Title> @tags` — the key in the
title must match the file. Module folders are PascalCase-with-hyphens (`Library-Management/`).

### `test-data/`

One JSON per feature — `AssetsInputs.json`, `DirectCostInputs.json`, `IndirectCostInputs.json`,
`PersonnelInputs.json`, `RealityCheckInputs.json`, `RevenuesInputs.json`, `SignUpInputs.json` — plus
`login.json` for credentials and shared login copy. Specs import these; **credentials are never hardcoded
in a spec.** A data file that is an array becomes one Playwright test per row.

### `config/`

| File | Contents |
| --- | --- |
| `testCaseFilter.ts` | The module registry: every module's `name`, `description` and `testCaseIds` (Jira keys), plus `activeModules`. Registering a module here is what makes the agent and `modules:list` aware of it. |
| `testMapping.ts` | Maps changed source paths (`filePatterns`) to test tags — drives `npm run test:area`. |
| `jira-us-keys.json`, `ado-us-ids_Draft.json` | User-story key mappings used by the Jira skills. |

### `.claude/`

`settings.json` plus `skills/` — 26 skill folders (`create-page-locators`, `create-selfhealing-page`,
`register-page-in-pom`, `tcs-to-plscript`, `execute-and-fix-tests`, `testcafe-to-playwright`, …). Invoke a
skill in Claude Code as `/<skill-name>`; see [`skills-index.md`](./skills-index.md).

### `.github/workflows/`

| Workflow | Trigger |
| --- | --- |
| `module-area-tests.yml` | Manual — run one module folder on demand. |
| `playwright.yml` | Manual — run by tag and browser project. |
| `scheduled-execution.yml` | Weekly (Fri 00:00 UTC) + manual. Brackets the run with `seed:forecast` / `seed:forecast:delete` and publishes the report to GitHub Pages. Adding a module to its `MODULES` env var is all that is needed to include it. |
| `qa-automation.yml` | Manual — the agent pipeline. |

### `brd/`, `docs/`, `logs/`, `test-logs/`

- `brd/` — BRD markdown/doc/pdf inputs, one file per feature (`Add_Employee.md`).
- `docs/` — all documentation, plus `docs/presentation/` (the skills slide deck).
- `logs/`, `test-logs/`, `test-results/`, `playwright-report/` — generated output. Git-ignored;
  `test-logs/` holds `test-execution.log`, `assertion-failures/` and `failure-screenshots/`.

### Never commit

`.env`, `db.env`, `playwright-auth.json`, `session-storage.json`, `.playwright-profile/`.

---

## 5. Adding a new test case — what goes in each folder

Two situations. Pick the column that matches.

| Folder | Feature/page already automated | Brand-new feature/page |
| --- | --- | --- |
| `src/locators/` | Add the missing locator entries only | **Create** `<page>-page-locators.ts` |
| `src/pages/` | Add the method(s) to the existing page class | **Create** `<page>-page-self-healing.ts` |
| `src/pages/pom-lazy-self-healing.ts` | — (already registered) | Add import + field + getter + report entry |
| `test-data/` | Add a row / field to the existing JSON | **Create** `<Feature>Inputs.json` |
| `tests/generated/` | Add `tc-*.spec.ts` to the existing module folder | **Create** `<Module>/` then the spec |
| `config/testCaseFilter.ts` | Append the TC id to the module's `testCaseIds` | Add a whole new module block + `activeModules` entry |
| `.github/workflows/scheduled-execution.yml` | — | Add the module to `MODULES` so it runs weekly |

### Step-by-step

**1. `src/locators/<page>-page-locators.ts`** — one entry per element the test touches:

```ts
import type { LocatorDefinition } from '../utils/self-healing-locator';

export const loansLocators = {
    loansLink: {
        selector: '//a[normalize-space(.)="Loans"]',
        metadata: { role: 'link', name: 'Loans', text: 'Loans',
                    description: 'navigation link that opens the Loans module' },
    },
    amountField: {
        selector: '[placeholder="Loan amount"]',
        metadata: { role: 'textbox', placeholder: 'Loan amount',
                    description: 'loan amount input' },
    },
} satisfies Record<string, LocatorDefinition>;
```

Good `metadata` is what makes Phase-2 semantic healing work — fill it in properly, it is not decoration.

**2. `src/pages/<page>-page-self-healing.ts`** — declare, build, then expose methods:

```ts
export class LoansPageSelfHealing extends SelfHealingPageBase {
    readonly loansLink:   SelfHealingLocator;
    readonly amountField: SelfHealingLocator;

    private readonly page:    Page;
    private readonly actions: AdvancedActionsHelper;
    private readonly assert:  AdvancedAssertionsHelper;

    constructor(page: Page, testName: string, aiProvider?: AIHealingProvider) {
        super();
        this.page    = page;
        this.actions = new AdvancedActionsHelper(page, testName);
        this.assert  = new AdvancedAssertionsHelper(page, testName);

        const logger = Logger.getLogger(`LoansPageSelfHealing-${testName}`);
        const L = loansLocators;
        const make = (def: typeof L[keyof typeof L]) =>
            SelfHealingLocator.from(page, def, logger, aiProvider);

        this.loansLink   = make(L.loansLink);
        this.amountField = make(L.amountField);
    }

    // ── Actions ──
    async openLoans() {
        await test.step('Open the Loans module', async () => {
            await this.actions.click(await this.loansLink.resolve(), 'Loans link');
        });
    }

    // ── Assertions ──  (all actions first, then all assertions — no interleaving)
    async assertPageLoaded() {
        await test.step('Assert the Loans page loaded', async () => {
            await this.assert.toBeVisible(await this.amountField.resolve(), 'loan amount field');
        });
    }
}
```

`test.step()` belongs **here**, not in the spec.

**3. `src/pages/pom-lazy-self-healing.ts`** — four edits, all mechanical:

```ts
import { LoansPageSelfHealing } from './loans-page-self-healing';   // 1
private _loansPage?: LoansPageSelfHealing;                          // 2

get loansPage(): LoansPageSelfHealing {                             // 3
    if (!this._loansPage) {
        this._loansPage = new LoansPageSelfHealing(this.page, this._testName ?? '', this._aiProvider);
    }
    return this._loansPage;
}
// 4 — add `this._loansPage,` to the array inside getHealingReport()
```

Forgetting edit **4** silently drops the page from the healing report. Or just run `/register-page-in-pom`.

**4. `test-data/<Feature>Inputs.json`** — an array of rows, one row per generated test:

```json
[
  {
    "test": "Verify a loan can be created with a valid amount",
    "amount": "50000",
    "expectedStatus": "Approved"
  }
]
```

**5. `tests/generated/<Module>/tc-<Key>-<kebab>.spec.ts`** — the spec, calling only page methods:

```ts
import { test } from '../../fixtures/self-healing-fixture';
import loginData from '../../../test-data/login.json';
import loansInputs from '../../../test-data/LoansInputs.json';

/**
 * @testcase TC-BB-101   @module Loans   @priority P1   @tags @loans @smoke
 * @preconditions App reachable at BASE_URL; credentials present in test-data/login.json.
 * @steps 1. Sign in  2. Open Loans  3. Create a loan  4. Assert it appears
 */
test.describe('Loans - create a loan', () => {
    for (const input of loansInputs) {
        test(`${input.test} @loans @P1 @smoke`,
            async ({ selfHealingFixture: { pomSelfHealing } }) => {
                await pomSelfHealing.loginPage.navigateToLogin();
                await pomSelfHealing.loginPage.fillAndSubmitSignInForm(
                    loginData.validUser.email, loginData.validUser.password);
                await pomSelfHealing.homePage.assertPageLoaded();

                await pomSelfHealing.loansPage.openLoans();
                await pomSelfHealing.loansPage.assertPageLoaded();
            },
        );
    }
});
```

Rules the spec must obey: import `test` from `tests/fixtures/self-healing-fixture` (never from
`@playwright/test`), no selectors, no `expect(...)`, no `test.step`, credentials from JSON only.

**6. `config/testCaseFilter.ts`** — register the module / TC id:

```ts
{ name: 'Loans', description: 'Loan creation and management', testCaseIds: ['BB-101', 'BB-102'] },
// …and add 'Loans' to activeModules
```

**7. Verify:**

```bash
npm run lint                          # type-check — catches an unregistered page immediately
npm run test:module MODULE=Loans      # run just the new module
npm run report                        # open the HTML report
```

---

## 6. Does the new test need a seeded forecast?

| Situation | What to do |
| --- | --- |
| The feature needs an existing forecast (e.g. Revenues) | Take the `seededForecast` fixture and bracket the run: `npm run seed:forecast && npm run test:module MODULE=Revenues; npm run seed:forecast:delete` |
| The feature creates its own data (e.g. Personnel) | Seed and tear down inside `test.beforeAll` / `test.afterAll` — see [`personnel-revenue-seeding.md`](./personnel-revenue-seeding.md) |
| The feature runs before any forecast exists (e.g. RealityCheck, SignUp, Login) | Nothing — no fixture, no bracket |

---

## 7. Generating the same files with skills

Everything in §5 can be produced by the AI skills instead of by hand — the skills auto-chain in this order:

```
/create-page-locators  →  /create-selfhealing-page  →  /register-page-in-pom
                       →  /migrate-test-to-selfhealing  →  /polish-generated-code
```

| Goal | Skill |
| --- | --- |
| Manual TC markdown → specs | `/tcs-to-plscript` |
| Jira TCs → specs | `/jira-tcs-to-plscript` |
| BRD → US → TC → specs → commit | `/brd-full-pipeline` (or `/jira-full-pipeline` to push to Jira) |
| Add one method to an existing page | `/add-method-to-page` |
| Run and repair failures | `/execute-and-fix-tests` |
| Diagnose a `trace.zip` | `/analyze-trace` |

Skills write files, they do not exempt you from the layering rules — review their output against §3.

---

## 8. Self-healing in one paragraph

Every `SelfHealingLocator` resolves in three phases: **(1) Primary** — the selector from the locator file;
**(2) Semantic** — Playwright role/label/placeholder/text strategies derived from `metadata`;
**(3) AI** — a Playwright-MCP browser snapshot sent to Claude (`ANTHROPIC_API_KEY`) or Gemini
(`GEMINI_API_KEY`), which returns a working selector. Phase 3 is skipped when no key is set. After each
test the fixture logs which locators used their primary selector and which healed — treat any healed
locator as a locator file that needs updating.

---

## 9. Commands

```bash
npm test                              # all tests
npm run test:module MODULE=<Name>     # one module folder
npm run test:area                     # tests mapped to changed source areas
npm run report                        # open the last HTML report
npm run lint                          # tsc --noEmit
npm run modules:list                  # modules from config/testCaseFilter.ts
npm run seed:forecast                 # create the shared forecast
npm run seed:forecast:delete          # delete it after all modules finish
npm run auth:reset                    # clear stored auth artefacts
npm run codegen                       # Playwright codegen
npm run install:browsers              # Playwright browsers + deps
npm run sync                          # sync issues from Jira
```

Auth model: there is **no** global pre-auth step. Every test signs in through the Login page with
credentials from `test-data/login.json`; the fixture starts a fresh browser context each time.

---

## 10. Checklist for a new test case

- [ ] Locator entries exist in `src/locators/<page>-page-locators.ts` with real `metadata`
- [ ] Page methods exist in `src/pages/<page>-page-self-healing.ts`, wrapped in `test.step()`, actions before assertions
- [ ] The page is registered in `pom-lazy-self-healing.ts` (import + field + getter + report entry)
- [ ] Values live in `test-data/<Feature>Inputs.json`; credentials come from `login.json`
- [ ] Spec is at `tests/generated/<Module>/tc-<Key>-<kebab>.spec.ts`, and the title key matches the filename
- [ ] Spec imports `test` from the self-healing fixture and contains no selectors / `expect` / `test.step`
- [ ] Tags added (`@module @P1 @smoke` / `@regression`)
- [ ] Module + TC id present in `config/testCaseFilter.ts`
- [ ] Seeding decided (§6)
- [ ] `npm run lint` clean, `npm run test:module MODULE=<Name>` green
- [ ] Nothing secret committed (`.env`, `playwright-auth.json`, `session-storage.json`, `.playwright-profile/`)
