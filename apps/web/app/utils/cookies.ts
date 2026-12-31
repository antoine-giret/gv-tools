// All httpOnly: set by the login routes, cleared by the logout route
export const SESSION_COOKIE = 'session_token';
// Short-lived, scoped to the login routes: proves the browser started the sign-in itself
export const LOGIN_PENDING_COOKIE = 'login_pending';
// Same scope: a code sent by email only works in the browser that asked for it
export const EMAIL_CODE_COOKIE = 'email_code';
