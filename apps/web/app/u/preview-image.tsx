/* eslint-disable @next/next/no-img-element -- ImageResponse only draws plain images */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { ImageResponse } from 'next/og';

import { SILHOUETTE_SIZE } from '../utils/geometry';
import { SITE_NAME } from '../utils/site';

export const PREVIEW_SIZE = { width: 1200, height: 630 };

// The .brand colors of globals.css, which this image cannot read
const colors = {
  accent: '#f2c230',
  background: '#047857',
  foreground: '#ffffff',
  line: '#3a937a',
  muted: '#d9eee5',
  subtle: '#03684b',
};

const ILLUSTRATION_SIZE = 454;

// ImageResponse downloads each emoji from a third party, and the whole image fails without it
const removeEmojis = (text: string) =>
  text
    .replace(
      /[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\u200d\ufe0f\u20e3]/gu,
      '',
    )
    .trim();

// Read once: they never change
let assets: Promise<[Buffer, Buffer, Buffer]> | undefined;
const loadAssets = () =>
  (assets ??= Promise.all([
    readFile(join(process.cwd(), 'assets/fonts/barlow-latin-500-normal.woff')),
    readFile(join(process.cwd(), 'assets/fonts/barlow-condensed-latin-600-normal.woff')),
    readFile(join(process.cwd(), 'public/logo.png')),
  ]));

// The image shown by the messaging apps and social networks under the link of a public page
export async function renderPreview({
  avatar,
  path,
  stats,
  subtitle,
  title,
}: {
  // A data URL
  avatar?: string | null;
  // From getSilhouettePath
  path?: string | null;
  stats: { label: string; value: string }[];
  subtitle?: string | null;
  title: string;
}) {
  const [barlow, barlowCondensed, logo] = await loadAssets();

  return new ImageResponse(
    <div
      style={{
        display: 'flex',
        width: '100%',
        height: '100%',
        padding: 64,
        gap: 56,
        alignItems: 'center',
        backgroundColor: colors.background,
        color: colors.foreground,
        fontFamily: 'Barlow',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, height: '100%' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <img alt="" height={56} src={toDataUrl(logo, 'image/png')} width={56} />
          <span style={{ fontFamily: 'Barlow Condensed', fontSize: 36 }}>{SITE_NAME}</span>
        </div>
        <div
          style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'center' }}
        >
          <div
            style={{
              display: 'block',
              fontFamily: 'Barlow Condensed',
              fontSize: title.length > 40 ? 56 : 80,
              lineClamp: 3,
              lineHeight: 1.1,
              wordBreak: 'break-word',
            }}
          >
            {removeEmojis(title)}
          </div>
          {subtitle ? (
            <div style={{ color: colors.muted, fontSize: 32, marginTop: 16 }}>
              {/* The dates hold thin spaces, which the font lacks */}
              {subtitle.replace(/\s/g, ' ')}
            </div>
          ) : null}
        </div>
        <div style={{ display: 'flex', gap: 56 }}>
          {stats.map(({ label, value }) => (
            <div key={label} style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
              <span style={{ color: colors.accent, fontFamily: 'Barlow Condensed', fontSize: 72 }}>
                {value}
              </span>
              <span style={{ color: colors.muted, fontSize: 32 }}>{label}</span>
            </div>
          ))}
        </div>
      </div>
      {avatar ? (
        <img
          alt=""
          height={320}
          src={avatar}
          style={{ border: `8px solid ${colors.line}`, borderRadius: 160, objectFit: 'cover' }}
          width={320}
        />
      ) : null}
      {path ? (
        <svg
          height={ILLUSTRATION_SIZE}
          style={{ backgroundColor: colors.subtle, borderRadius: 24 }}
          viewBox={`0 0 ${SILHOUETTE_SIZE} ${SILHOUETTE_SIZE}`}
          width={ILLUSTRATION_SIZE}
        >
          <path
            d={path}
            fill="none"
            stroke={colors.accent}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.2}
          />
        </svg>
      ) : null}
    </div>,
    {
      ...PREVIEW_SIZE,
      fonts: [
        { name: 'Barlow', data: barlow, weight: 500 },
        { name: 'Barlow Condensed', data: barlowCondensed, weight: 600 },
      ],
      // A year by default: what is made private again must not stay on the CDN
      headers: { 'Cache-Control': 'public, max-age=0, s-maxage=300' },
    },
  );
}

export const toDataUrl = (data: Buffer, type: string) =>
  `data:${type};base64,${data.toString('base64')}`;

export const previewNotFound = () => new Response(null, { status: 404 });
