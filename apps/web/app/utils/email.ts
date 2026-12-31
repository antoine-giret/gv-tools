export async function sendEmail(to: string, subject: string, text: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    // Never on a deployed site: the logs would hold the codes
    if (process.env.NODE_ENV !== 'development') throw new Error('RESEND_API_KEY is not set');
    console.log(`Email to ${to}\n${subject}\n\n${text}`);
    return;
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: 'Mon activité vélo <connexion@monactivitevelo.fr>',
      to: [to],
      subject,
      text,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok)
    throw new Error(`Resend responded ${response.status}: ${await response.text()}`);
}
