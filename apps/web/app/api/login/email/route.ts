import { USERNAME_MAX_LENGTH } from '@repo/models';
import { NextRequest, NextResponse } from 'next/server';

import { EMAIL_CODE_COOKIE } from '../../../utils/cookies';
import { createSignInCode, deleteSignInCode, findUserByEmail } from '../../../utils/db';
import { sendEmail } from '../../../utils/email';
import { frontendUrl } from '../sign-in';

const EMAIL_MAX_LENGTH = 254;
// Strict on purpose: "x<someone@site.fr>" would reach someone without counting as them
const EMAIL_PATTERN = /^[^\s@<>,;:"()[\]\\]+@[a-z\d-]+(\.[a-z\d-]+)+$/;

// Sends a code to sign in, or to sign up when there is a username
export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    email?: unknown;
    username?: unknown;
  } | null;
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (email.length > EMAIL_MAX_LENGTH || !EMAIL_PATTERN.test(email))
    return NextResponse.json({ detail: 'Invalid email.' }, { status: 400 });

  const signUp = body?.username !== undefined;
  const username = typeof body?.username === 'string' ? body.username.trim() : '';
  if (signUp && (!username || username.length > USERNAME_MAX_LENGTH))
    return NextResponse.json({ detail: 'Invalid username.' }, { status: 400 });

  // Set by Vercel, which overwrites what the browser sends
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '';
  const signInCode = await createSignInCode(email, ip, signUp ? username : null);
  if (!signInCode) return NextResponse.json({ detail: 'Too many codes.' }, { status: 429 });

  const { code, token } = signInCode;
  try {
    // The answer is the same without an account: only the owner of the address learns it
    const known = signUp || (await findUserByEmail(email));
    const ignore = "Si vous n'avez rien demandé, ignorez cet email.";
    await sendEmail(
      email,
      known
        ? {
            subject: `${code} est votre code de connexion`,
            title: 'Votre code de connexion',
            intro: "Saisissez ce code dans le navigateur où vous l'avez demandé.",
            action: { code },
            notes: ['Il est valable 10 minutes. Ne le communiquez à personne.', ignore],
          }
        : {
            subject: 'Aucun compte avec cette adresse',
            title: 'Aucun compte avec cette adresse',
            intro:
              "Vous avez demandé à vous connecter à Mon activité vélo, mais aucun compte n'utilise cette adresse.",
            action: { label: 'Créer un compte', url: frontendUrl('/signup', request).href },
            notes: [ignore],
          },
      frontendUrl('/logo.png', request).href,
    );
  } catch (err) {
    console.error('Sign-in email not sent', err);
    await deleteSignInCode(token);

    return NextResponse.json({ detail: 'Email not sent.' }, { status: 502 });
  }

  const response = new NextResponse(null, { status: 204 });
  response.cookies.set(EMAIL_CODE_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 10 * 60,
    path: '/api/login',
  });

  return response;
}
