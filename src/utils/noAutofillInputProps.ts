/**
 * Shared input attributes to prevent Chrome Android from showing its
 * floating Autofill keyboard accessory bar (passwords / cards / addresses)
 * above the mobile soft keyboard on non-credential inputs.
 */
export const NO_AUTOFILL_INPUT_PROPS = {
  autoComplete: 'off',
  autoCorrect: 'off',
  spellCheck: false,
  'aria-autocomplete': 'none',
  'data-lpignore': 'true',
  'data-1p-ignore': 'true',
  'data-bwignore': 'true',
  'data-form-type': 'other',
} as const;

export const NO_AUTOFILL_TEXT_INPUT_PROPS = {
  type: 'search' as const,
  inputMode: 'text' as const,
  ...NO_AUTOFILL_INPUT_PROPS,
} as const;
