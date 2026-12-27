# How to Add Test Cases for a New Feature

A simple, step-by-step guide for this framework (Playwright + TypeScript + self-healing Page Objects).

---

## 1. The Big Picture — 4 Layers

Every feature in this repo is split into **4 layers**. Never skip one, never merge two together.

```
                    ┌────────────────────────────────────────┐
   WHAT you test →  │  SPEC        tests/generated/<Module>/ │   "Login with valid creds"
                    │              tc-*.spec.ts              │   No selectors here!
                    └──────────────────┬─────────────────────┘
                                       │ calls
                    ┌──────────────────▼─────────────────────┐
   ENTRY POINT   →  │  POM         src/pages/                │   pomSelfHealing.loginPage
                    │              pom-lazy-self-healing.ts  │   One registry of all pages
                    └──────────────────┬─────────────────────┘
                                       │ creates
                    ┌──────────────────▼─────────────────────┐
   HOW you do it →  │  PAGE OBJECT src/pages/                │   clickAddRevenue()
                    │              <page>-page-self-healing.ts│  assertPageLoaded()
                    └──────────────────┬─────────────────────┘
                                       │ reads
                    ┌──────────────────▼─────────────────────┐
   WHERE it is   →  │  LOCATORS    src/locators/             │   'button[data-test="save"]'
                    │              <page>-page-locators.ts   │   Pure data, no logic
                    └────────────────────────────────────────┘

   + TEST DATA:  test-data/<Feature>Inputs.json   ← emails, values, expected results
```

**The golden rule:**

- A **spec** only says *what* happens (business steps).
- A **page object** says *how* it happens (click, fill, assert).
- A **locator file** says *where* the element is (the selector).
- **Test data** says *with which values*.

---

## 2. Folder Map

| Path | What lives here |
|---|---|
| `src/locators/` | Selector files — one per page |
| `src/pages/` | Page object classes — one per page |
| `src/pages/pom-lazy-self-healing.ts` | Registry that exposes every page object to tests |
| `tests/generated/<Module>/` | The actual `.spec.ts` test files, grouped by module |
| `tests/fixtures/self-healing-fixture.ts` | The `test` you import in every spec |
| `test-data/` | JSON input files |
| `config/testCaseFilter.ts` | Module registry (module name + its test-case IDs) |
| `src/utils/advanced-actions-helper.ts` | `click`, `fill`, `goto`, `selectOption`… (logging + screenshots built in) |
| `src/utils/advanced-assertions-helper.ts` | `toBeVisible`, `toHaveText`, `toHaveURL`… |
| `playwright.config.ts` | Timeouts, baseURL, reporters, browser |

---

## 3. The Steps (adding tests for a brand-new feature)

Let's pretend the new feature is **"Loans"**.

### Step 0 — Setup (once)

```bash
npm install
npm run install:browsers
cp .env.example .env        # then fill in what you need
```

Put your login credentials in `test-data/login.json` (never hardcode them in a spec).

---

### Step 1 — Write the locator file

Create `src/locators/loans-page-locators.ts`:

```typescript
import type { LocatorDefinition } from '../utils/self-healing-locator';

export const loansLocators = {

    addLoanButton: {
        selector: 'button[data-automation-test="auto-button-addLoan"]',
        metadata: {
            role:        'button',
            name:        'Add Loan',
            text:        'Add Loan',
            description: 'Add Loan button on the Loans page',
        },
    },

    loanNameInput: {
        selector: 'input[placeholder="Loan name"]',
        metadata: {
            role:        'textbox',
            placeholder: 'Loan name',
            description: 'Loan name text input inside the Add Loan form',
        },
    },

    saveButton: {
        selector: 'button[type="submit"].btn-primary',
        metadata: {
            role:        'button',
            name:        'Save',
            description: 'Save button that submits the Add Loan form',
        },
    },

} satisfies Record<string, LocatorDefinition>;
```

**Why `metadata` matters:** it powers **self-healing**. If the CSS selector breaks, the framework
automatically retries using role/label/placeholder, and (if an AI key is set in `.env`) asks an AI to
find the element live in the browser. So write a *good, specific* `description`.

Fields available in `metadata`: `role`, `name`, `label`, `placeholder`, `text`, `altText`,
`testId`, `type`, and `description` (required).

> Tip: run `npm run codegen` to open the app and let Playwright suggest selectors for you.

---

### Step 2 — Write the page object

Create `src/pages/loans-page-self-healing.ts`:

```typescript
import { test, type Page } from '@playwright/test';
import { SelfHealingPageBase } from './self-healing-page-base';
import { SelfHealingLocator, type AIHealingProvider } from '../utils/self-healing-locator';
import { loansLocators } from '../locators/loans-page-locators';
import { Logger } from '../utils/Logger';
import { AdvancedActionsHelper } from '../utils/advanced-actions-helper';
import { AdvancedAssertionsHelper } from '../utils/advanced-assertions-helper';

export class LoansPageSelfHealing extends SelfHealingPageBase {
    readonly addLoanButton: SelfHealingLocator;
    readonly loanNameInput: SelfHealingLocator;
    readonly saveButton:    SelfHealingLocator;

    private readonly page:    Page;
    private readonly actions: AdvancedActionsHelper;
    private readonly assert:  AdvancedAssertionsHelper;

    constructor(page: Page, testName: string, aiProvider?: AIHealingProvider) {
        super();
        this.page    = page;
        this.actions = new AdvancedActionsHelper(page, testName);
        this.assert  = new AdvancedAssertionsHelper(page, testName);

        const logger = Logger.getLogger(`LoansPageSelfHealing-${testName}`);

        this.addLoanButton = SelfHealingLocator.from(page, loansLocators.addLoanButton, logger, aiProvider);
        this.loanNameInput = SelfHealingLocator.from(page, loansLocators.loanNameInput, logger, aiProvider);
        this.saveButton    = SelfHealingLocator.from(page, loansLocators.saveButton,    logger, aiProvider);
    }

    // ── Actions ──────────────────────────────────────────────────────────────

    async clickAddLoan(): Promise<void> {
        await test.step('Click Add Loan', async () => {
            await this.actions.click(await this.addLoanButton.get(), 'Click the Add Loan button');
        });
    }

    async fillLoanName(name: string): Promise<void> {
        await test.step(`Fill loan name: ${name}`, async () => {
            await this.actions.fill(await this.loanNameInput.get(), name, 'Fill loan name');
        });
    }

    async save(): Promise<void> {
        await test.step('Save the loan', async () => {
            await this.actions.click(await this.saveButton.get(), 'Click Save');
        });
    }

    // ── Assertions ───────────────────────────────────────────────────────────

    async assertLoanFormVisible(): Promise<void> {
        await test.step('Assert Add Loan form is visible', async () => {
            await this.assert.toBeVisible(await this.loanNameInput.get(), 'Loan name input is visible');
            await this.assert.toBeVisible(await this.saveButton.get(),    'Save button is visible');
        });
    }
}
```

**Three rules for page objects:**

1. Always `extends SelfHealingPageBase` — you get the healing report for free.
2. Wrap every method in `test.step(...)` — this is what makes the HTML report readable.
3. Use `this.actions.*` / `this.assert.*`, **not** raw `page.click()` — the helpers add logging,
   failure screenshots, and stability waits.

Helpers you already have:

- **Actions:** `goto`, `click`, `clickOption`, `fill`, `clear`, `waitForVisible`, `getText`, `selectOption`
- **Assertions:** `toBeVisible`, `toBeHidden`, `toHaveText`, `toContainText`, `toHaveValue`, `toBeEmpty`,
  `toHaveCount`, `toBeEnabled`, `toBeDisabled`, `toBeChecked`, `toBeEditable`, `toBeFocused`,
  `toHaveAttribute`, `toHaveClass`, `toHaveCSS`, `toHaveURL`, `toContainURL`, `toHaveTitle`

---

### Step 3 — Register the page in the POM

Open `src/pages/pom-lazy-self-healing.ts` and add **three things**:

```typescript
// 1) import at the top
import { LoansPageSelfHealing } from './loans-page-self-healing';

// 2) private field, with the other fields
private _loansPage?: LoansPageSelfHealing;

// 3) lazy getter, with the other getters
/** Returns the LoansPageSelfHealing instance, creating it on first access */
get loansPage(): LoansPageSelfHealing {
    if (!this._loansPage) {
        this._loansPage = new LoansPageSelfHealing(
            this.page,
            this._testName ?? '',
            this._aiProvider,
        );
    }
    return this._loansPage;
}
```

Also add `this._loansPage` to the `pages` array inside `getHealingReport()` so the healing
summary includes it.

> Skip typing this by hand: run `/register-page-in-pom`.

---

### Step 4 — Add test data (if the test needs values)

Create `test-data/LoansInputs.json`:

```json
{
  "validLoan": {
    "name": "Equipment Loan",
    "amount": "50000"
  }
}
```

Reuse `test-data/login.json` for credentials — don't duplicate them.

---

### Step 5 — Write the spec

Create `tests/generated/Loans/tc-BB-101-add-a-new-loan.spec.ts`:

```typescript
/**
 * @testcase  TC-BB-101
 * @title     Add a new loan
 * @module    Loans
 * @area      Financial Plan
 * @priority  1
 * @tags      @loans @P1 @smoke
 *
 * @preconditions
 *   - A registered BznsBuilder account exists
 *   - Credentials come from test-data/login.json
 *
 * @steps
 *   1. Sign in
 *   2. Open the Loans section
 *   3. Click "Add Loan"
 *   4. Fill in the loan name
 *   5. Save and assert the loan appears
 */

import { test, expect } from '../../fixtures/self-healing-fixture';
import loginData from '../../../test-data/login.json';
import loansData from '../../../test-data/LoansInputs.json';

test.describe('Loans - Add a new loan', () => {

    test(
        'TC-BB-101: Add a new loan @loans @P1 @smoke',
        async ({ selfHealingFixture: { pomSelfHealing } }) => {

            // ── Sign in ──────────────────────────────────────────────────────
            await pomSelfHealing.loginPage.navigateToLogin();
            await pomSelfHealing.loginPage.openSignInModal();
            await pomSelfHealing.loginPage.fillAndSubmitSignInForm(
                loginData.validUser.email,
                loginData.validUser.password,
            );
            await pomSelfHealing.homePage.assertPageLoaded();

            // ── Add the loan ─────────────────────────────────────────────────
            await pomSelfHealing.loansPage.clickAddLoan();
            await pomSelfHealing.loansPage.assertLoanFormVisible();
            await pomSelfHealing.loansPage.fillLoanName(loansData.validLoan.name);
            await pomSelfHealing.loansPage.save();
        },
    );

});
```

**Spec rules (important):**

- Import `test` from `../../fixtures/self-healing-fixture` — **never** from `@playwright/test`.
- No CSS selectors in a spec. No `page.click()`. Only `pomSelfHealing.<page>.<method>()`.
- No `test.step()` in a spec — that belongs in the page object.
- No hardcoded credentials.

---

### Step 6 — Register the module

Open `config/testCaseFilter.ts` and add your module to the `modules` array:

```typescript
{
  name: 'Loans',
  description: 'Loan creation and management',
  testCaseIds: ['BB-101', 'BB-102'],
},
```

---

### Step 7 — Run it

```bash
npm run lint                            # type-check first — catches most mistakes
npm run test:module MODULE=Loans        # run just your module
npm test                                # run everything
npm run report                          # open the HTML report
```

Run a single test by title or tag:

```bash
npx playwright test -g "TC-BB-101"
npx playwright test --grep "@smoke"
npx playwright test --headed            # watch it in a real browser
npx playwright test --debug             # step through it
```

If your feature needs a pre-seeded forecast (like Revenues does), bracket the run:

```bash
npm run seed:forecast && npm run test:module MODULE=Loans; npm run seed:forecast:delete
```

---

## 4. Naming Conventions (follow exactly)

| Thing | Pattern | Example |
|---|---|---|
| Locator file | `<page>-page-locators.ts` | `loans-page-locators.ts` |
| Locator export | `<page>Locators` | `loansLocators` |
| Page object file | `<page>-page-self-healing.ts` | `loans-page-self-healing.ts` |
| Page object class | `<Page>PageSelfHealing` | `LoansPageSelfHealing` |
| Module folder | PascalCase, hyphens for spaces | `Loans/`, `Library-Management/` |
| Spec file | `tc-<Key>-<kebab-description>.spec.ts` | `tc-BB-101-add-a-new-loan.spec.ts` |
| Test title | `TC-<Key>: <Title> @tags` | `TC-BB-101: Add a new loan @loans @P1` |
| Test data file | `<Feature>Inputs.json` | `LoansInputs.json` |

Tags to use: `@smoke`, `@regression`, `@P1` / `@P2` / `@P3`, plus a feature tag like `@loans`.

---

## 5. Adding a Test to an *Existing* Feature

Much shorter — the page object already exists:

1. Does the page object already have the methods you need?
   - **Yes** → jump to step 3.
   - **No** → add the missing selector to `src/locators/<page>-page-locators.ts`,
     then add the method to `src/pages/<page>-page-self-healing.ts` (or run `/add-method-to-page`).
2. Add any new values to the feature's `test-data/*.json`.
3. Create the new `tc-<Key>-<description>.spec.ts` in the existing module folder.
4. Add the new TC ID to `config/testCaseFilter.ts`.
5. `npm run lint` → `npm run test:module MODULE=<Name>`.

---

## 6. Let the Skills Do the Work

This repo ships Claude Code skills that automate most of the above. Type these in Claude Code:

| Skill | What it does |
|---|---|
| `/create-page-locators` | Build a locator file from selectors you extracted |
| `/create-selfhealing-page` | Turn a locator file into a page object class |
| `/register-page-in-pom` | Wire a new page object into `pom-lazy-self-healing.ts` |
| `/add-method-to-page` | Add one action or assertion to an existing page object |
| `/uss-to-tcs` | User stories → manual test cases |
| `/tcs-to-plscript` | Manual test cases → Playwright specs |
| `/brd-full-pipeline` | BRD → user stories → test cases → specs, end to end |
| `/execute-and-fix-tests` | Run tests, inspect failures in a live browser, fix, re-run |
| `/analyze-trace` | Read a `trace.zip` from a failure and suggest the fix |

Typical fast path for a new feature:

`/create-page-locators` → `/create-selfhealing-page` → `/register-page-in-pom` → `/tcs-to-plscript` → `/execute-and-fix-tests`

---

## 7. Final Checklist

- [ ] Locator file created; every entry has a specific `description` in `metadata`
- [ ] Page object created; extends `SelfHealingPageBase`
- [ ] Every page-object method wrapped in `test.step(...)`
- [ ] Uses `this.actions.*` / `this.assert.*`, no raw `page.*` calls
- [ ] Page registered in `pom-lazy-self-healing.ts` (import + field + getter + healing report)
- [ ] Test data added to `test-data/`; no hardcoded credentials
- [ ] Spec imports `test` from `tests/fixtures/self-healing-fixture`
- [ ] Spec has **zero** selectors and **zero** `test.step()` calls
- [ ] File name and test title follow the naming table
- [ ] Module + TC IDs added to `config/testCaseFilter.ts`
- [ ] `npm run lint` passes
- [ ] `npm run test:module MODULE=<Name>` passes

---

## 8. When Something Fails

| Symptom | What to do |
|---|---|
| Element not found | Improve the locator's `metadata` — self-healing needs good `role` / `name` / `description` |
| Test flaky | Call `this.actions.waitForVisible(...)` before acting; see `docs/radix-ui-actions-handeling.md` |
| Want to see the failure | `npm run report`, or open the `trace.zip` and run `/analyze-trace` |
| Login issues | `npm run auth:reset`, then re-run |
| Type errors | `npm run lint` — it points at the exact line |
| Need to see the browser | `npx playwright test --headed`, or set `headless: false` in `playwright.config.ts` |

Further reading in `docs/`: `self-healing-locators.md`, `skills-index.md`,
`radix-ui-actions-handeling.md`, `analyze-trace-skill.md`.
