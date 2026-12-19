const ERROR_KEY_BY_CODE: Record<string, string> = {
  'auth/invalid-credential': 'auth.errors.invalidCredential',
  'auth/wrong-password': 'auth.errors.invalidCredential',
  'auth/user-not-found': 'auth.errors.invalidCredential',
  'auth/invalid-email': 'auth.validation.emailInvalid',
  'auth/email-already-in-use': 'auth.errors.emailInUse',
  'auth/weak-password': 'auth.errors.weakPassword',
  'auth/too-many-requests': 'auth.errors.tooManyRequests',
  'auth/popup-closed-by-user': 'auth.errors.popupClosed',
  'auth/cancelled-popup-request': 'auth.errors.popupClosed',
  'auth/popup-blocked': 'auth.errors.popupBlocked',
  'auth/credential-already-in-use': 'auth.errors.credentialInUse',
  'auth/network-request-failed': 'auth.errors.networkError',
  'auth/operation-not-allowed': 'auth.errors.operationNotAllowed',
  'auth/invalid-api-key': 'auth.errors.notConfigured',
};

export function getAuthErrorKey(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = String((error as { code: unknown }).code);
    return ERROR_KEY_BY_CODE[code] ?? 'auth.errors.generic';
  }
  if (error instanceof Error && error.message === 'auth/no-user') {
    return 'auth.errors.noUser';
  }
  if (error instanceof Error && error.message === 'auth/not-configured') {
    return 'auth.errors.notConfigured';
  }
  return 'auth.errors.generic';
}

export function isCredentialAlreadyInUse(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    String((error as { code: unknown }).code) === 'auth/credential-already-in-use'
  );
}
