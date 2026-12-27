import { test, type Page } from '@playwright/test';
import { SelfHealingPageBase } from './self-healing-page-base';
import { SelfHealingLocator, type AIHealingProvider } from '../utils/self-healing-locator';
import { loginLocators } from '../locators/login-page-locators';
import { Logger } from '../utils/Logger';
import { AdvancedActionsHelper } from '../utils/advanced-actions-helper';
import { AdvancedAssertionsHelper } from '../utils/advanced-assertions-helper';

/**
 * LoginPageSelfHealing — Page Object for the BznsBuilder auth page.
 *
 * The sign-in flow is two-step:
 *   1. Click the trigger button on /auth to open the sign-in modal
 *   2. Fill email + password inside the modal and submit
 *
 * All locators support three-phase self-healing:
 *   Phase 1 → primary CSS/XPath selector
 *   Phase 2 → semantic Playwright strategies (role, label, placeholder …)
 *   Phase 3 → AI healing via Playwright MCP (opt-in, requires aiProvider)
 */
export class LoginPageSelfHealing extends SelfHealingPageBase {
    readonly acceptCookiesButton:  SelfHealingLocator;
    readonly emailInput:           SelfHealingLocator;
    readonly passwordInput:        SelfHealingLocator;
    readonly signInSubmitButton:   SelfHealingLocator;
    readonly signInModal:          SelfHealingLocator;
    readonly errorToast:           SelfHealingLocator;
    readonly invalidFormatMsg:     SelfHealingLocator;
    readonly activateAccountNotice: SelfHealingLocator;
    readonly forgotPasswordLink:   SelfHealingLocator;

    private readonly page:    Page;
    private readonly actions: AdvancedActionsHelper;
    private readonly assert:  AdvancedAssertionsHelper;

    constructor(page: Page, testName: string, aiProvider?: AIHealingProvider) {
        super();
        this.page    = page;
        this.actions = new AdvancedActionsHelper(page, testName);
        this.assert  = new AdvancedAssertionsHelper(page, testName);

        const logger = Logger.getLogger(`LoginPageSelfHealing-${testName}`);

        this.acceptCookiesButton  = SelfHealingLocator.from(page, loginLocators.acceptCookiesButton,  logger, aiProvider);
        this.emailInput           = SelfHealingLocator.from(page, loginLocators.emailInput,           logger, aiProvider);
        this.passwordInput        = SelfHealingLocator.from(page, loginLocators.passwordInput,        logger, aiProvider);
        this.signInSubmitButton   = SelfHealingLocator.from(page, loginLocators.signInSubmitButton,   logger, aiProvider);
        this.signInModal          = SelfHealingLocator.from(page, loginLocators.signInModal,          logger, aiProvider);
        this.errorToast           = SelfHealingLocator.from(page, loginLocators.errorToast,           logger, aiProvider);
        this.invalidFormatMsg     = SelfHealingLocator.from(page, loginLocators.invalidFormatMsg,     logger, aiProvider);
        this.activateAccountNotice = SelfHealingLocator.from(page, loginLocators.activateAccountNotice, logger, aiProvider);
        this.forgotPasswordLink   = SelfHealingLocator.from(page, loginLocators.forgotPasswordLink,   logger, aiProvider);
    }

    // ── Navigation ──────────────────────────────────────────────────────────

    /** Navigate to the BznsBuilder root — the app auto-redirects to /auth */
    async navigateToLogin(): Promise<void> {
        await test.step('Navigate to BznsBuilder auth page', async () => {
            await this.actions.goto('/', 'Navigate to BznsBuilder — auto-redirects to /auth');
            await this.acceptCookiesIfShown();
        });
    }

    /** Click "Accept All" on the cookie banner; does nothing when the banner does not appear. */
    async acceptCookiesIfShown(): Promise<void> {
        await test.step('Accept all cookies', async () => {
            // Raw probe: the banner is optional, so its absence must not trigger self-healing.
            const banner = this.page.locator(loginLocators.acceptCookiesButton.selector);
            const shown = await banner.waitFor({ state: 'visible', timeout: 10000 }).then(() => true, () => false);
            if (!shown) return;
            await this.actions.click(await this.acceptCookiesButton.get(), 'Click Accept All cookies');
            await banner.waitFor({ state: 'hidden' });
        });
    }

    // ── Action Methods ───────────────────────────────────────────────────────

    /**
     * Fill email + password inside an already-open modal and click submit.
     * Call openSignInModal() first if the modal is not yet open.
     */
    async fillAndSubmitSignInForm(email: string, password: string): Promise<void> {
        await test.step(`Fill and submit sign-in form: ${email}`, async () => {
            await this.actions.fill(await this.emailInput.get(), email, 'Fill email field');
            await this.actions.fill(await this.passwordInput.get(), password, 'Fill password field', true);
            await this.actions.click(await this.signInSubmitButton.get(), 'Click Sign in submit button');
        });
    }

    /**
     * Open the auth page and sign in with the given account. Used as setup by non-Login specs;
     * the caller still asserts the landing page (e.g. homePage.waitForDashboardLoaded()).
     */
    async signInAs(email: string, password: string): Promise<void> {
        await test.step(`Sign in as ${email}`, async () => {
            await this.navigateToLogin();
            await this.fillAndSubmitSignInForm(email, password);
        });
    }
    

    /** Click "Forgot password?" in the already-open sign-in modal */
    async openForgotPasswordForm(): Promise<void> {
        await test.step('Open forgot-password form', async () => {
            await this.actions.click(await this.forgotPasswordLink.get(15000), 'Click Forgot password?');
        });
    }

    /**
     * Sign out by discarding the session, then return to the auth page. The app keeps its token
     * in web storage as well as cookies, and web storage can only be cleared from a page on the
     * app's origin — so this must run while the browser is on the app.
     */
    async signOutByClearingSession(): Promise<void> {
        await test.step('Sign out by clearing the session', async () => {
            await this.page.evaluate(() => {
                localStorage.clear();
                sessionStorage.clear();
            });
            await this.page.context().clearCookies();
            await this.navigateToLogin();
        });
    }

    // ── Assertion Methods ────────────────────────────────────────────────────

    /** Assert the main auth page is loaded with the inline sign-in form visible */
    async assertAuthPageVisible(): Promise<void> {
        await test.step('Assert auth page is visible', async () => {
            // The app needs a few seconds to boot and redirect / → /auth — wait for the form first
            // (longer than the 2 s probe default), so the URL check below runs on a settled page.
            await this.assert.toBeVisible(await this.signInModal.get(15000), 'Sign-in form is visible');
            await this.assert.toHaveURL(/\/auth/, 'Auth page URL contains /auth');
        });
    }


    /** Assert the error snackbar is displayed after a failed sign-in attempt */
    async assertErrorToastVisible(): Promise<void> {
        await test.step('Assert error toast is visible', async () => {
            await this.assert.toBeVisible(await this.errorToast.get(), 'Error toast notification is visible');
        });
    }

    /** Assert the "Invalid email format" inline validation message is visible */
    async assertInvalidFormatMsgVisible(): Promise<void> {
        await test.step('Assert invalid email format message is visible', async () => {
            await this.assert.toBeVisible(await this.invalidFormatMsg.get(), 'Invalid email format message is visible');
        });
    }

    /** Assert the "Please, verify your email!" snackbar is visible after signing in with an unverified email */
    async assertUnactivatedAccount(): Promise<void> {
        await test.step('Assert "Activate your account to sign in" notice is visible', async () => {
            await this.assert.toBeVisible(await this.activateAccountNotice.get(), '"Activate your account to sign in" notice is visible');
        });
    }
}
