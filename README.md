# KINK web app and backend foundation

## Run locally

Use Node.js 24.20 or newer. From this folder, run:

```sh
npm start
```

Then open <http://127.0.0.1:4173>. The local server hosts the front end and its same-origin API. Opening `index.html` directly still runs the browser-only preview, but account syncing and shared comments need the server.

The development database is created at `data/kink.sqlite` and is excluded from source control. Set `KINK_DB_PATH` to choose a different database file. The server binds to `127.0.0.1` by default. A remote bind requires `KINK_COOKIE_SECURE=1` and an HTTPS reverse proxy.

## Connected in the local backend

- Account creation, sign-in, and sign-out with password hashing and an HTTP-only session cookie.
- Per-account sync for likes, saved items, follows, and selected creator workspace metadata.
- Shared comments for the current feed previews. Posting requires an account; comments are rendered as text.
- Inner Circle purchase requests are account-gated and fail closed until a supported payment provider and verified webhook are connected. Browser clicks never unlock paid videos or activate KINK Monthly.
- Nudes story media is stored in browser IndexedDB with a 24-hour expiry and remains on that device; it is not shared or synced by this development backend.
- The Admin Dashboard has a server-side password session, section-specific create/edit/delete, draft/publish, search and category filters, and counts. Published content is stored in Supabase and is loaded into the existing Home, Crave, Nudes Photos, and Inner Circle sections.
- Admin video and image uploads are signed by the server and sent directly from the browser to Cloudinary; the project never stores the media files. Pasted HTTPS Cloudinary and Doodstream links are also supported.
- Inner Circle media URLs are withheld unless the signed-in KINK account has an active row in `inner_circle_subscriptions`. Payment checkout and the trusted webhook that would create or renew that row are still separate work.
- SQLite persistence, request-size limits, same-origin checks, and basic rate limits for account and comment requests.

The signup checkbox records an adult self-attestation only. It does not verify age or identity. Uploading to a public adult-content service still requires a production age-assurance, consent review, moderation, and takedown workflow. Payments and creator payouts are not connected. Do not use this local server as a public production deployment.

## Admin Dashboard and Supabase setup

1. In Supabase, open **SQL Editor** and run [`supabase/schema.sql`](supabase/schema.sql). The tables deny direct browser access; the KINK server uses a server-only Supabase secret key and applies publication and subscriber checks.
2. Copy `.env.example` to `.env` and set `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `KINK_ADMIN_PASSWORD` (at least 16 characters), `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`. Legacy Supabase projects can use `SUPABASE_SERVICE_ROLE_KEY` instead. Keep `.env` private; never put a Supabase secret or Cloudinary API secret in HTML or browser JavaScript.
3. Run `npm start`, then open <http://127.0.0.1:4173/admin.html>. The four section tabs manage Home videos, Crave videos, Nudes photos, and monthly Inner Circle videos.

The admin page shell can be loaded without a login, but all dashboard data, writes, deletes, status changes, and Cloudinary signatures require the password session. Uploaded files go from the browser directly to Cloudinary. To show Inner Circle video URLs, a trusted billing webhook must later keep `inner_circle_subscriptions` up to date using the KINK account UUID.

The existing `vercel.json` deploys static files only. It cannot run these protected Node API routes. Production requires hosting this Node server behind HTTPS (with persistent availability), or a separate serverless API deployment before the dashboard can be used on the Vercel site.

The front end is split into three files so each kind of change has a clear home:

- `index.html` contains the page structure and text. Video cards are listed under the Home feed.
- `styles.css` contains colors, layout, responsive rules, and component styling.
- `app.js` contains navigation, the entry screen, search and category filters, title sorting, creator and live-preview follows, comments, likes, saved videos, and quick previews.
- `backend-bootstrap.js` loads account state before the browser UI initializes; `backend-client.js` bridges account actions, shared comments, and persistent preferences to the API.
- `server.js` serves the app and the local SQLite API without external packages.
- The Create tab contains the KINK Creator Studio wireframe. Profile and draft metadata are browser-local; ID checks, consent vault, media uploads, moderation, messaging, billing, and payouts are not connected.

## Editing the feed

Home, Crave, Nudes Photos, and Inner Circle content is managed in the Admin Dashboard and fetched from Supabase through the server. Do not add production media cards to the HTML manually.

## Browser-only preview

You can still open `index.html` directly to inspect the UI without the backend. In that mode, interactions remain browser-local and shared accounts/comments are unavailable.

See `ARCHITECTURE.md` for the proposed backend and `IMPLEMENTATION_STATUS.md` for what remains before a public launch.
