import type { LocatorDefinition } from '../utils/self-healing-locator';

/**
 * Locator repository for SignUpSelfHealing — BznsBuilder sign-up / registration page.
 *
 * Sign-up is now a full page (/auth/register), reached from the "Sign up" link on /auth —
 * no longer a modal. Covers the language switcher, the social-login options, the register form
 * (first & last name / email / password), and the inline validation + success messages.
 *
 * Note: `auto-button-register` is used twice — an <a> "Sign up" link on /auth and the
 * <button> submit on /auth/register — so selectors are qualified by tag.
 *
 * Verified against https://uat-app.bznsbuilder.com/auth/register unless marked otherwise.
 */
export const signupLocators = {

    languageBtn: {
        // Language switcher button (shows "العربية" in English, "English" in Arabic)
        selector: 'button[data-automation-test="auto-button-language"]',
        metadata: {
            role: 'button',
            description: 'language switcher button on the auth pages',
        },
    },

    socialMediaButtons: {
        // Social-login button group (Google / LinkedIn)
        selector: '.btn-social',
        metadata: {
            description: 'social media login button(s) on the auth pages',
        },
    },

    signUpFormBtn: {
        // "Sign up" link on /auth — navigates to /auth/register
        selector: 'a[data-automation-test="auto-button-register"]',
        metadata: {
            role: 'link',
            text: 'Sign up',
            description: '"Sign up" link on the auth sign-in page that opens the register page',
        },
    },

    signInFormBtn: {
        // "Sign in" link on /auth/register — navigates back to /auth.
        // Tag-qualified: the sign-in submit <button> on /auth shares this data-automation-test.
        selector: 'a[data-automation-test="auto-button-login"]',
        metadata: {
            role: 'link',
            text: 'Sign in',
            description: '"Sign in" link on the register page that opens the sign-in form',
        },
    },
    // ─── Social login options ────────────────────────────────────────────────
    googleButton: {
        // .btn-social filtered by its own text — both social buttons share identical markup
        selector: (page) => page.locator('.btn-social').filter({ hasText: 'Google' }),
        metadata: {
            text: 'Google',
            description: 'Google social-login option on the auth pages',
        },
    },
    linkedinButton: {
        // .btn-social filtered by its own text — both social buttons share identical markup
        selector: (page) => page.locator('.btn-social').filter({ hasText: 'LinkedIn' }),
        metadata: {
            text: 'LinkedIn',
            description: 'LinkedIn social-login option on the auth pages',
        },
    },

    // ─── Register form fields ────────────────────────────────────────────────
    email: {
        selector: 'input[data-automation-test="auto-input-email"]',
        metadata: {
            role: 'textbox',
            label: 'Email',
            placeholder: 'name@company.com',
            description: 'email input on the register/sign-up form',
        },
    },

    password: {
        selector: 'input[data-automation-test="auto-input-password"]',
        metadata: {
            label: 'Password',
            placeholder: 'At least 8 characters',
            description: 'password input on the register/sign-up form',
        },
    },

    signUpBtn: {
        // Submits the register form
        selector: 'button[data-automation-test="auto-button-register"]',
        metadata: {
            role: 'button',
            name: 'Sign up',
            text: 'Sign up',
            description: 'register/sign-up submit button',
        },
    },

    firstName: {
        selector: 'input[data-automation-test="auto-input-name"]',
        metadata: {
            role: 'textbox',
            label: 'First name',
            description: 'first-name input on the register/sign-up form',
        },
    },

    lastName: {
        selector: 'input[data-automation-test="auto-input-lastName"]',
        metadata: {
            role: 'textbox',
            label: 'Last name',
            description: 'last-name input on the register/sign-up form',
        },
    },

    // ─── Validation / success messages ───────────────────────────────────────
    requiredMsg: {
        // Each empty field now has its own message ("Enter your first name", "Enter your last name",
        // "Enter your email address", "Create a password") — matches any of them
        selector: (page) => page.locator('span.error').filter({
            hasText: /Enter your (first name|last name|email address)|Create a password/,
        }),
        metadata: {
            description: 'required-field inline validation message(s) on the register/sign-up form',
        },
    },

    invalidMailFormatMsg: {
        selector: (page) => page.locator('span.error').filter({ hasText: 'Enter a valid email' }),
        metadata: {
            text: 'Enter a valid email, like name@company.com',
            description: 'invalid email format validation message on the register/sign-up form',
        },
    },

    existedEmailMsg: {
        selector: (page) => page.locator('span.error').filter({ hasText: 'The email has already been taken' }),
        metadata: {
            text: 'The email has already been taken',
            description: 'duplicate-email validation message on the register/sign-up form',
        },
    },

    invalidPasswordFormatMsg: {
        // Password strength is now a rules checklist under the field; met rules get `is-met`.
        // Matches the checklist while at least one rule is still unmet.
        selector: 'ul.rules:has(li:not(.is-met))',
        metadata: {
            description: 'password-rules checklist with at least one unmet rule on the register/sign-up form',
        },
    },

    activationNotice: {
        // Inline activation notice shown on the register page after a successful sign-up
        selector: (page) => page.locator('app-auth-notice div.notice[role="status"]')
            .filter({ hasText: 'Check your inbox to activate your account' }),
        metadata: {
            role: 'status',
            text: 'Check your inbox to activate your account',
            description: '"Check your inbox to activate your account" notice shown after a successful registration',
        },
    },


} satisfies Record<string, LocatorDefinition>;
