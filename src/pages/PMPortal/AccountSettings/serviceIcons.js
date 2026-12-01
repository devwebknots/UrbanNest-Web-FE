// serviceIcons.js — icon for a service, picked from its name; anything else = the generic service icon.
// Single source: Billing & Payments (included chips) · Services (details pop-up).
const SERVICE_ICONS = [
  [/lease/i, 'ti-file-text'], [/portal/i, 'ti-user'], [/web/i, 'ti-device-desktop'], [/screen/i, 'ti-shield-check'],
  [/rent|payment/i, 'ti-cash'], [/maint/i, 'ti-tool'],
];
export const serviceIcon = name => (SERVICE_ICONS.find(([re]) => re.test(name || '')) || [null, 'ti-stack-2'])[1];
