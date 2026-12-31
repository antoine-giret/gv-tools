import { SITE_NAME } from './site';

// Written by the app only: nothing here is escaped, so never put what a user typed in it
type TEmail = {
  subject: string;
  title: string;
  intro: string;
  // What the email is for: a code to copy or a link to follow
  action: { code: string } | { label: string; url: string };
  notes: string[];
  // Where to stop these emails
  settings?: { label: string; url: string };
};

const titleFont = "font-family: 'Barlow Condensed', 'Arial Narrow', Arial, sans-serif";
const textFont = 'font-family: Barlow, system-ui, Arial, sans-serif';

const renderText = ({ title, intro, action, notes, settings }: TEmail) =>
  [
    title,
    intro,
    'code' in action ? action.code : `${action.label} : ${action.url}`,
    ...notes,
    ...(settings ? [`${settings.label} : ${settings.url}`] : []),
    SITE_NAME,
  ].join('\n\n');

// Tables and inline styles, with the colors of globals.css: many mail apps know neither flexbox
// nor variables. The dark theme only shows in those that read the style tag
const renderHtml = (
  { title, intro, action, notes, settings }: TEmail,
  logoUrl: string,
) => `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light dark">
    <meta name="supported-color-schemes" content="light dark">
    <title>${title}</title>
    <style>
      @media (prefers-color-scheme: dark) {
        .page { background: #17211c !important; }
        .card { background: #1f2b25 !important; border-color: #33433a !important; }
        .text { color: #e4eae6 !important; }
        .muted { color: #a3b1a9 !important; }
      }
    </style>
  </head>
  <body class="page" style="margin: 0; background: #f4f6f3">
    <table class="page" role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background: #f4f6f3">
      <tr>
        <td align="center" style="padding: 32px 16px">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width: 480px">
            <tr>
              <td style="padding-bottom: 24px">
                <img src="${logoUrl}" alt="" width="40" height="40" style="vertical-align: middle; margin-right: 12px">
                <span class="text" style="${titleFont}; font-size: 22px; font-weight: 600; color: #1e2622; vertical-align: middle">${SITE_NAME}</span>
              </td>
            </tr>
            <tr>
              <td class="card" style="background: #ffffff; border: 1px solid #d5dcd7; border-radius: 6px; padding: 32px 24px">
                <h1 class="text" style="margin: 0 0 12px; ${titleFont}; font-size: 30px; line-height: 1.1; font-weight: 800; color: #1e2622">${title}</h1>
                <p class="text" style="margin: 0 0 24px; ${textFont}; font-size: 16px; line-height: 24px; color: #1e2622">${intro}</p>
                ${
                  'code' in action
                    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td align="center" bgcolor="#047857" style="background: #047857; border-radius: 6px; padding: 20px 8px; ${titleFont}; font-size: 48px; line-height: 1; font-weight: 800; letter-spacing: 8px; color: #ffffff">${action.code}</td>
                  </tr>
                </table>`
                    : `<table role="presentation" cellpadding="0" cellspacing="0">
                  <tr>
                    <td bgcolor="#047857" style="background: #047857; border-radius: 6px">
                      <a href="${action.url}" style="display: inline-block; padding: 12px 24px; ${textFont}; font-size: 16px; font-weight: 600; color: #ffffff; text-decoration: none">${action.label}</a>
                    </td>
                  </tr>
                </table>`
                }
                ${notes
                  .map(
                    (note, i) =>
                      `<p class="muted" style="margin: ${i ? 12 : 24}px 0 0; ${textFont}; font-size: 14px; line-height: 20px; color: #4b5650">${note}</p>`,
                  )
                  .join('\n                ')}
                ${
                  settings
                    ? `<p style="margin: 12px 0 0; ${textFont}; font-size: 14px; line-height: 20px"><a class="muted" href="${settings.url}" style="color: #4b5650">${settings.label}</a></p>`
                    : ''
                }
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
`;

export async function sendEmail(to: string, email: TEmail, logoUrl: string) {
  const text = renderText(email);
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    // Never on a deployed site: the logs would hold the codes
    if (process.env.NODE_ENV !== 'development') throw new Error('RESEND_API_KEY is not set');
    console.log(`Email to ${to}\n${email.subject}\n\n${text}`);
    return;
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: `${SITE_NAME} <connexion@monactivitevelo.fr>`,
      to: [to],
      subject: email.subject,
      text,
      html: renderHtml(email, logoUrl),
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok)
    throw new Error(`Resend responded ${response.status}: ${await response.text()}`);
}
