This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Progressive Web App

The production app is installable as a PWA. Its manifest is available at
`/manifest.webmanifest`; the service worker caches versioned Next.js static assets
and provides an offline fallback page. It does not cache personalized pages or API
responses. The service worker is disabled during development.

## Session

The server session expires after 30 days; logging out only ends it. If it is
missing, the app asks the user to sign in again. Network and server errors do not
sign the user out.

## Accounts

Users sign in with a 6-digit code sent to their email or, when `GOOGLE_CLIENT_ID`
and `GOOGLE_CLIENT_SECRET` are set, with Google. An email belongs to one user.
Signing in with Google links the user who has the same email (only when Google
verified it), or creates an account. `/signup` creates one from a username and an
email, once the code is checked; a known email just signs in. On `/login`, the page
says the same thing whether the email is known or not: an unknown one is sent a link
to the sign-up instead of a code.

A code works once, for 10 minutes, for 5 attempts and only in the browser that asked
for it. A new one cancels the previous ones of the email. Requests are limited to one
a minute (sign-ins and sign-ups apart) and 5 an hour for an email, and 20 an hour for
an IP address. The codes are stored hashed in `sign_in_codes`, whose rows are deleted
after an hour. Emails are sent with [Resend](https://resend.com) from
`connexion@monactivitevelo.fr`, whose domain must be verified there: set
`RESEND_API_KEY`. Without it, `yarn dev` prints the emails in the console, and a
production build answers that the email could not be sent.

Geovelo does not sign in: from "Mon compte", a user links it to get its traces, and
its email is ignored. Google is linked from there too. Linking an account that already
has its own user merges the two and keeps the email of the signed-in one, unless both
have Geovelo or both have Google. Google cannot be unlinked; Geovelo can, which keeps
the data and stops the syncs.
Linking another Geovelo account than the previous one deletes or archives the
previous account's data (the archive is never synced again).

The Geovelo token never reaches the browser: the server stores it encrypted with
`TOKEN_ENCRYPTION_KEY` (required, any long random string). When Geovelo refuses
it, Geovelo shows as unlinked until it is linked again.

## Traces sync

The server syncs the Geovelo traces into the database every hour for users signed in
during the last 30 days, and lists all of them once a day to drop what was deleted on
Geovelo. It uses the stored Geovelo token.

The stats, the traces shown on the heatmap and the commutes are read from the
database. Changes made to the traces in the app (title, type or deletion) are saved in
the database first and marked as pending: the sync sends them to Geovelo before reading it back, and never
overwrites a pending change. A change is sent right away when Geovelo is linked,
dropped when Geovelo answers 404, and retried at the next sync on other errors. Stats are grouped by day in the Europe/Paris time zone.

## Bikes

Bikes are managed from "Mon compte". The name can only be left out when the brand and the model
are both set. At most one bike is the default: it is preselected when a ride is finished or a GPX
file imported, and set on the new traces synced from Geovelo. The first sync of a Geovelo account
sets none, so that the history is not given a recent bike. Bikes are never sent to Geovelo, and
deleting one keeps its traces.

The distance of a bike is the sum of its traces, unless the user types one: it covers the rides
started until then, and only the next ones are added. A past trace given to the bike afterwards, or
taken from it, changes nothing, but a deleted one is always subtracted.

Each bike has a page with its photo and its maintenance log. The photo is resized by the browser
(WebP or JPEG, 1600 px and 1 MB at most, without EXIF data) and stored in the object storage, like the
avatars. The distance of a maintenance is prefilled with the one of the bike that day, the current
distance without the rides started since, then stored as typed: changing the distance of the bike
does not change it. Deleting a bike deletes both.

## Trace photos

Photos are added to a trace from its page, 20 at most, and shown on the stages of the trips. The
browser resizes each one like the photo of a bike, without EXIF data, and makes a thumbnail of
400 px: the pages only load the thumbnails, and the photo once opened. The date and the
GPS position of a photo are read from its EXIF data beforehand and stored: the date sorts the photos
of a trace or a stage, those without one first, and both are shown on the opened photo. Without a GPS
position, as Android often removes it, the one of the ride at that time is used, except for the
Geovelo traces, which have no times. Deleting a trace, here or on
Geovelo, deletes its photos. The row of a deleted photo stays without a trace until its files are
removed from the bucket: right after the request, or at a next sync if it failed.

## Public profile

The profile of a user is private until they make it public from "Mon compte". It is then shown to
anyone at `/u/<publicId>`, with the traces and trips made public one by one: from the page of each, or
when a ride recorded in the app is saved. Imported and synced traces are always private at first.

- The addresses only hold random public ids, never the numeric ones, and search engines are asked not
  to index them.
- The distance and the number of traces cover every trace, private ones included.
- A public trip shows the line of all its traces, even the private ones, which stay out of the profile.
- The photos of a public trace, and of every trace of a public trip, are shown unless they are hidden
  one by one, from the opened photo. Neither their date nor their position is sent. A hidden photo
  is no longer served, but a browser that already loaded it may keep it for an hour.
- The server removes what is within 300 m of both ends of each line. The time, the bike and the source
  of a trace are never sent.
- A signed-in user can ask to follow the owner of any profile. Once accepted, they see the profile and
  what was made public even while the profile is private. Any other signed-in user with the link of a
  private profile, or who searches for its exact username, only sees its name and avatar.
- The previews of the links are kept by the CDN, so they only ever show public profiles.
- Anything else not public shows "Page introuvable". The status of that page is 200, as the layout is already
  being streamed.
- `users."createdAt"` becomes the date of the Geovelo account once linked, so the sign-up date is in
  `"signedUpAt"`. It was lost for the users linked before, who have the day the project started instead.

## Community

The rows of `follows` hold the requests to follow and the accepted ones. They are answered from
"Communauté", under the "Abonnements" tab, which shows how many are waiting.

- The feed of "Communauté" shows what the user and those they follow made public, latest first. A trip is
  placed at its last day and stands for its traces, and is left out without any date.
- A refusal is final and silent: the request still looks sent to the person who made it, who can cancel
  and send it again without the other one seeing it.
- Either side can end a follow, without telling the other. The person can then ask again.
- The first request to someone and every acceptance are emailed, unless it is turned off in "Mon compte".
  The names are left out of the emails, as their owners could write anything there.
- A user can send 20 first requests a day.
- Anyone signed in is found from "Abonnements" by their whole username, even with a private profile. Only
  the case is ignored, and nothing is suggested. Usernames are not unique: 10 people are shown at most. A
  user can search 50 times a day (UTC).
- The author of an entry and their followers can comment on it, and the followers can react to it. Only
  they see the reactions and comments: never the public pages. Besides the feed, they are on
  `/dashboard/community/<trace|trip>/<public id>`, where the emails lead, and on the author's own page of
  the trace or trip.
- The reactions and comments of a person who no longer follows the author are hidden, and so are those of
  an activity made private. They come back with the follow or the activity.
- A user can post 100 comments a day. The author is emailed once a day at most for each activity.

## Images

The avatars, the bike photos and the trace photos are stored in the private `uploads` bucket of Neon Object Storage,
declared in `neon.ts`. The database only holds their key, and the API routes check the session before
reading the files. A replaced or deleted image is removed from the bucket. Locally,
`docker-compose.yml` runs an S3 server instead.

`neon deploy` and `neon env pull` write the credentials of the **production** database and bucket to
`.env.local`, which takes precedence over `.env`: delete it before running `yarn dev`.

On Vercel, set `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`:

- With the values of the production branch, for the **Production** environment only. A preview using
  them could delete production images.
- With the values of its own Neon branch, for each preview. The Neon integration for Vercel creates
  the branch and sets `DATABASE_URL`, but not these. Without them, images cannot be loaded or saved
  there.

## Commutes

The home and work addresses, the commutes and their occurrences are imported from
Geovelo once, by the first sync after an account is linked. They then only live in the
database: changes are neither read from nor sent to Geovelo. A Geovelo commute within 300 m
of one already created in the app, at both ends, joins it instead of being added.

Commutes are managed on the FMD page, with or without Geovelo:

- A commute has an optional first and last day, and only matches the traces in between.
  Adding one matches the traces recorded since its first day.
- Moving an address, or choosing another one, ends the commute the day before the chosen
  date and creates a new one from that date, for this commute only. The validated, refused
  and manual occurrences since that date go to the new commute. If the old one has no day
  left, it is removed and all its occurrences are kept.
- Names and distances change in place. A name is shared by every commute using the address,
  and a distance also changes the past FMD amounts.
- Archiving sets the last day: the past still counts. Reactivating removes it and matches
  the traces recorded since. Deleting also deletes the occurrences.

Addresses are placed on a map or searched with the public IGN geocoder
(`data.geopf.fr`, France only, no key). The server calls it, so it only gets the text typed, at most
every 2 seconds per open form.

After each sync, the new or changed traces are matched with every enabled commute of their day:

| Start         | End           | Occurrence                |
| ------------- | ------------- | ------------------------- |
| near home     | near work     | `homeToWork`, `validated` |
| near work     | near home     | `workToHome`, `validated` |
| anywhere else | near work     | `homeToWork`, `potential` |
| near work     | anywhere else | `workToHome`, `potential` |

"Near" means within 300 m. Loops from work to work are ignored. Only validated
occurrences count for the FMD, at most one per day and direction. A refused
occurrence is kept so that it is not detected again, and can still be validated from
the calendar. An occurrence without a trace
was added manually.

## Heatmap

Explored zones are read from the synchronized database cells, independently of
the simplified traces displayed on the map. For a selected month or year, cells
are filtered by the local dates of their visits; the all-time view includes all
stored cells. New zones are those first visited during the selected period.

Run the request error handling and heatmap tests with Node.js 22:

```bash
node --experimental-strip-types --test tests/fetch-api.test.mjs tests/heatmap-cells.test.mjs tests/traces-sync.test.mjs tests/commutes.test.mjs
```

The commute rules written in SQL are tested against a PostgreSQL database, **wiped first**,
whose name must end with `test`:

```bash
TEST_DATABASE_URL=postgres://localhost:5432/geovelo_tools_test node --experimental-strip-types --test tests/commutes-db.test.mjs
```

The tests of the images also need the local S3 server (`docker compose up storage`):

```bash
TEST_DATABASE_URL=postgres://localhost:5432/geovelo_tools_test node --experimental-strip-types --test tests/images-db.test.mjs
```

So are the rules of the sign-in codes:

```bash
TEST_DATABASE_URL=postgres://localhost:5432/geovelo_tools_test node --experimental-strip-types --test tests/sign-in-db.test.mjs
```

And those of the public profile:

```bash
TEST_DATABASE_URL=postgres://localhost:5432/geovelo_tools_test node --experimental-strip-types --test tests/public-db.test.mjs
```

And those of the follows:

```bash
TEST_DATABASE_URL=postgres://localhost:5432/geovelo_tools_test node --experimental-strip-types --test tests/follows-db.test.mjs tests/interactions-db.test.mjs
```
