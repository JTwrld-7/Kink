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
- SQLite persistence, request-size limits, same-origin checks, and basic rate limits for account and comment requests.

The signup checkbox records an adult self-attestation only. It does not verify age or identity and does not unlock explicit content. The current feed remains sample UI. Uploads, video hosting/playback, age-assurance providers, moderation, live broadcasts, messages, payments, and creator payouts still need their dedicated services and operational workflows. Do not use this local server as a public production deployment.

The front end is split into three files so each kind of change has a clear home:

- `index.html` contains the page structure and text. Video cards are listed under the Home feed.
- `styles.css` contains colors, layout, responsive rules, and component styling.
- `app.js` contains navigation, the entry screen, search and category filters, title sorting, creator and live-preview follows, comments, likes, saved videos, and quick previews.
- `backend-bootstrap.js` loads account state before the browser UI initializes; `backend-client.js` bridges account actions, shared comments, and persistent preferences to the API.
- `server.js` serves the app and the local SQLite API without external packages.
- The Create tab contains the KINK Creator Studio wireframe. Profile and draft metadata are browser-local; ID checks, consent vault, media uploads, moderation, messaging, billing, and payouts are not connected.

## Editing the feed

Each `<article class="feed-item">` in `index.html` is one Home feed card. The matching category is in the `feedCategories` array near the top of the feed setup in `app.js`; keep the order aligned when adding or removing a card.

## Browser-only preview

You can still open `index.html` directly to inspect the UI without the backend. In that mode, interactions remain browser-local and shared accounts/comments are unavailable.

See `ARCHITECTURE.md` for the proposed backend and `IMPLEMENTATION_STATUS.md` for what remains before a public launch.
