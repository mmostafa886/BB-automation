import type { LocatorDefinition } from '../utils/self-healing-locator';

/**
 * Locator repository for ResetPasswordPageSelfHealing — the page opened by the link in the
 * "Reset your BznsBuilder password" email (/auth/reset-password?token=…).
 *
 * Verified against https://uat-app.bznsbuilder.com/auth/reset-password.
 */
export const resetPasswordLocators = {

    newPasswordInput: {
        selector: 'input[data-automation-test="auto-input-NewPassword"]',
        metadata: {
            placeholder: 'New password',
            description: 'new password input on the reset-password page',
        },
    },

    confirmNewPasswordInput: {
        selector: 'input[data-automation-test="auto-input-ConfirmNewPassword"]',
        metadata: {
            placeholder: 'Confirm new password',
            description: 'confirm new password input on the reset-password page',
        },
    },

    submitButton: {
        selector: 'button[data-automation-test="auto-button-submit"]',
        metadata: {
            role: 'button',
            name: 'Submit',
            text: 'Submit',
            description: 'Submit button on the reset-password page',
        },
    },

    successMessage: {
        // Inline success notice — shown for ~5 s before the page auto-redirects into the app
        selector: (page) => page.locator('div.notice--success[role="status"]')
            .filter({ hasText: 'Your password has been updated' }),
        metadata: {
            role: 'status',
            text: 'Your password has been updated',
            description: '"Your password has been updated" notice confirming the password was changed',
        },
    },

} satisfies Record<string, LocatorDefinition>;
