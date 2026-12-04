// testVariables.js — TEST SWITCHES (THE ONE place for every testing flag: skip a step, or force a pop-up open)
// ─────────────────────────────────────────────────────────────────────────────
//   true  = bypass: that check / save is SKIPPED and the flow goes straight to the next screen
//   false = normal: the real flow runs, nothing is skipped
//
// Change a value, save the file → the dev server reloads the page with the new value.
// SAFE BY DESIGN: bypass only works in local development (npm start). In a production build every switch is
// treated as false, even if it was left true here by mistake.
// A bypassed step sends NOTHING to the backend (no validation, no upload, no save, no payment, no submit), so later
// screens can look empty. The backend's own security is never bypassed.
//
// How to add a new switch:
//   1. add it below:            MY_NEW_SWITCH: false,
//   2. use it in the page:      import { bypass } from '<path>/testVariables';
//                               if (bypass('MY_NEW_SWITCH')) { navigate('/next-page'); return; }
// ─────────────────────────────────────────────────────────────────────────────

export const TEST_VARIABLES = {
  // MASTER switch for the whole Org PMS onboarding: true = every step below is bypassed
  BYPASS_ORG_ONBOARDING_ALL: true,

  // Org PMS onboarding, one by one  (/org-onboarding/step-…)
  BYPASS_ORG_STEP_1_COMPANY:     false,   // required fields + save          → Step 2
  BYPASS_ORG_STEP_2_DOCUMENTS:   false,   // required documents + upload     → Step 3
  BYPASS_ORG_STEP_3_INTEGRATION: false,   // method choice + save            → Step 4
  BYPASS_ORG_STEP_4_PLAN:        false,   // plan choice + subscription      → Step 5
  // Step 5 (Additional Services) is optional already — nothing to bypass
  BYPASS_ORG_STEP_6_PAYMENT:     false,   // card details + save             → Step 7
  BYPASS_ORG_STEP_7_SUBMIT:      false,   // real submit                     → "submitted" screen only (nothing is sent)

  // Verify Ownership invite page  (/verify-ownership?token=…)
  // true = the invite-link check is skipped (any token, or none, works) and sample invite data is shown;
  //        Submit / OTP / Resend send nothing and just move to the next screen (OTP: no code needed).
  BYPASS_VERIFY_OWNERSHIP: true,
  // only used while the switch above is true:
  VERIFY_OWNERSHIP_TEST_SCENARIO: 'NEW_USER',  // 'NEW_USER' | 'EXISTING_USER' | 'PENDING_LANDLORD' | 'EXISTING_LANDLORD'
  VERIFY_OWNERSHIP_TEST_SCREEN:   'FORM',      // 'FORM' | 'OTP' (NEW_USER only) | 'DONE' | 'LOADING'
                                               // | 'TOKEN_INVALID' | 'TOKEN_EXPIRED' | 'TOKEN_ALREADY_USED'

  // UI preview: true = the pop-up is forced open so its look can be checked (no payment, no save needed)
  SHOW_LISTING_PUBLISHED_MODAL: false,   // Create Listing Step 4 success  (/landlord-portal/property/<id>/unit/<uid>/list/step-4)
  SHOW_PROPERTY_SAVED_MODAL:    false,   // Add Property success, as soon as the page loads  (/landlord-portal/add-property · /pm-portal/properties/add)
};

// master switch → the switches it covers (by name prefix)
const MASTERS = { BYPASS_ORG_ONBOARDING_ALL: 'BYPASS_ORG_STEP_' };

export function bypass(name) {
  if (process.env.NODE_ENV !== 'development') return false;
  if (!(name in TEST_VARIABLES)) {
    // eslint-disable-next-line no-console
    console.warn(`[testVariables] unknown switch "${name}" — add it to TEST_VARIABLES`);
    return false;
  }
  if (TEST_VARIABLES[name] === true) return true;
  return Object.keys(MASTERS).some(m => TEST_VARIABLES[m] === true && name.startsWith(MASTERS[m]));
}

// Same rule (development only), named for the SHOW_… switches.
export const preview = bypass;

// For non-true/false test settings (e.g. which sample scenario to show). Development only, like bypass().
export function testValue(name) {
  if (process.env.NODE_ENV !== 'development') return undefined;
  return TEST_VARIABLES[name];
}
