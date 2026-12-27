import type { LocatorDefinition } from '../utils/self-healing-locator';

/**
 * Locator repository for LoginPageSelfHealing — BznsBuilder auth page.
 *
 * The sign-in form is rendered inline on /auth (no trigger button, no modal).
 *
 * All selectors are verified against https://uat-app.bznsbuilder.com/auth.
 * Phase-2 semantic metadata provides automatic fallback if the primary CSS drifts.
 */
export const loginLocators = {

    acceptCookiesButton: {
        // CookieYes banner; the tag excludes the second "Accept All" in its hidden preferences dialog
        selector: 'button[data-cky-tag="accept-button"]',
        metadata: {
            role:        'button',
            name:        'Accept All',
            description: '"Accept All" button on the cookie consent banner',
        },
    },


    emailInput: {
        selector: 'input[data-automation-test="auto-input-email"]',
        metadata: {
            role:        'textbox',
            label:       'Email',
            placeholder: 'name@company.com',
            description: 'Email text input in the BznsBuilder inline sign-in form',
        },
    },

    passwordInput: {
        selector: 'input[data-automation-test="auto-input-password"]',
        metadata: {
            role:        'textbox',
            label:       'Password',
            placeholder: 'Your password',
            description: 'Password input in the BznsBuilder inline sign-in form',
        },
    },

    signInSubmitButton: {
        selector: 'button[data-automation-test="auto-button-login"]',
        metadata: {
            role:        'button',
            name:        'Sign in',
            text:        'Sign in',
            description: 'Sign in submit button in the BznsBuilder inline sign-in form',
        },
    },

    signInModal: {
        // No modal any more — points at the inline sign-in form that replaced it
        selector: 'form:has(input[data-automation-test="auto-input-email"])',
        metadata: {
            description: 'Inline sign-in form on the BznsBuilder auth page (replaces the former sign-in modal)',
        },
    },

    forgotPasswordLink: {
        selector: 'a[data-automation-test="auto-link-forgetPassword"]',
        metadata: {
            role:        'link',
            text:        'Forgot password?',
            description: '"Forgot password?" link in the BznsBuilder inline sign-in form',
        },
    },

    errorToast: {
        // Inline API error banner shown on sign-in failure ("Incorrect email or password")
        selector: 'div.api-error[role="alert"]',
        metadata: {
            role:        'alert',
            text:        'Incorrect email or password',
            description: 'Inline API error banner shown when sign-in fails',
        },
    },

    invalidFormatMsg: {
        // Inline validation message shown under the email field on bad email format
        selector: 'input[data-automation-test="auto-input-email"] ~ span.error',
        metadata: {
            text:        'Enter a valid email, like name@company.com',
            description: 'Inline invalid-email validation message shown under the email input in the sign-in form',
        },
    },

    activateAccountNotice: {
        // Inline warning notice shown when signing in with an unactivated account
        selector: (page) => page.locator('div.notice--warning[role="status"]')
            .filter({ hasText: 'Activate your account to sign in' }),
        metadata: {
            role:        'status',
            text:        'Activate your account to sign in',
            description: '"Activate your account to sign in" warning notice shown when signing in with an unactivated account',
        },
    },

} satisfies Record<string, LocatorDefinition>;
