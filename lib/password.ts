export const PASSWORD_RULE = 'At least 8 characters, with a letter and a number.';
export function passwordProblem(value: unknown): string | null {
  if (typeof value !== 'string' || value.length < 8 || !/[a-z]/i.test(value) || !/\d/.test(value)) return `Choose a stronger password. ${PASSWORD_RULE}`;
  // bcrypt ignores everything after 72 bytes
  return new TextEncoder().encode(value).length > 72 ? 'That password is too long. Keep it under 72 characters.' : null;
}
