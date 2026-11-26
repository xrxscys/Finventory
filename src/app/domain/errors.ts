/** An expected, user-facing failure (e.g. a blocked delete). The message is shown as-is. */
export class UserError extends Error {
  override name = 'UserError';
}

/** Message to show for any thrown value: user errors as-is, everything else generic. */
export function errorMessage(e: unknown): string {
  if (e instanceof UserError) return e.message;
  console.error(e);
  return 'Something went wrong. Please try again.';
}
