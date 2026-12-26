export interface PasswordRule {
  label: string;
  test: (password: string) => boolean;
}

export const PASSWORD_RULES: PasswordRule[] = [
  { label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { label: 'At least one uppercase letter (A-Z)', test: (p) => /[A-Z]/.test(p) },
  { label: 'At least one number (0-9)', test: (p) => /[0-9]/.test(p) },
  { label: 'At least one special character (e.g. @, #, $, !, %, &)', test: (p) => /[^A-Za-z0-9]/.test(p) },
];

export function isPasswordValid(password: string): boolean {
  return PASSWORD_RULES.every((rule) => rule.test(password));
}
