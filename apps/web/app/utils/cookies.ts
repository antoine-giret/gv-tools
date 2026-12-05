// All httpOnly: set by the login callback, cleared by the logout route
export const SESSION_COOKIE = 'session_token';
export const AUTHORIZATION_COOKIE = 'authorization_token';
export const USER_ID_COOKIE = 'user_id';
// Short-lived, scoped to the login routes: proves the browser started the sign-in itself
export const LOGIN_PENDING_COOKIE = 'login_pending';
