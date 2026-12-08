# KINK adult creator platform architecture

This is a vendor-neutral plan for a lawful, adults-only video platform. The existing `index.html` is a visual placeholder; it is not connected to accounts, video playback, age verification, or payments.

## Product and revenue model

- **Free discovery feed:** platform-selected promotional previews introduce creators and their work. Preview visibility and playback still follow age, jurisdiction, rights, and moderation rules; preview access is not permission to redistribute a full work.
- **Paid creator pages:** each creator has a profile and protected content page. Fans need an active subscription to that creator to access full content. Enforce this entitlement in the API and playback authorization service for every request.
- **Illustrative price and split:** `$20/month` is the current example subscription. The proposed split is 80% to the creator and 20% to the platform. Keep prices and split configurable, and account for processor fees, refunds, taxes, chargebacks, and the creator agreement.
- **Creator publishing:** creators can manage profiles and submit work, but content stays private or quarantined until identity, age, consent, rights, and policy checks are complete. A fan subscription does not replace those checks.
- **Launch marketing:** official brand accounts on X, Instagram, and Facebook can build awareness and direct adults to the service. Keep marketing separate from product accounts and creator subscriptions, and check each platform's ad rules before campaigns.

## Creator Studio product requirements

The KINK Creator Studio presents onboarding before publishing tools. The onboarding flow must verify the creator's age and identity through an approved ID and live-selfie provider, collect a creator agreement, and verify age, identity, and written consent for every performer on each work before upload. Identity and release evidence belong in a separate encrypted, access-controlled vault; the front end must never collect or locally store those documents.

The creator workspace covers profile media and bio, subscription tiers and free previews, private drafts and scheduling, thumbnails and metadata, per-release access rules, verified co-performer records, subscription and one-off revenue, transparent fees, payout history, fan messaging and controls, analytics, reports, appeals, and account deletion. Each of these requires server-side authorization, audit records, and appropriate provider integrations before it can affect real users or content.

Safety gates apply across the workflow: hold every upload for rights, age, consent, and moderation review; scan for child sexual abuse material and immediately remove and report confirmed material; support fast non-consensual-content and withdrawn-consent takedowns; prohibit minors, coercion, hidden-camera material, and deepfakes of real people. Build two-factor authentication, encrypted evidence storage, watermarking, DMCA handling, spending controls, clear cancellation, and a monitored support and appeals operation before launch. Never use fake creator messages or bots that impersonate creators.

The current Creator Studio is a local wireframe/prototype. A small development API now provides account sessions, non-sensitive preference sync, and shared comments when the app is served with `npm start`; it uses a local SQLite database and is not a production deployment. It still does not perform identity verification, consent validation, scanning, moderation, publishing, payments, messaging, or takedowns.

## System map

```mermaid
flowchart LR
  Viewer[Viewer web app] --> Edge[CDN and WAF]
  Edge --> Web[Web frontend]
  Web --> API[Application API]
  API --> Auth[Identity and age-check adapter]
  API --> DB[(Postgres: users, catalog, rights, moderation)]
  API --> Pay[Payment provider adapter]
  API --> Sign[Playback authorization]
  Sign --> CDN[Private video CDN]
  CDN --> Store[(Private object storage: HLS renditions)]

  Creator[Creator or rights-holder portal] --> API
  Admin[Trust and safety console] --> API
  Source[Approved video source] --> Intake[Ingest service]
  Intake --> Quarantine[(Quarantine storage)]
  Intake --> Review[Rights, age, consent, and moderation review]
  Review --> Queue[Transcode queue]
  Queue --> Worker[Transcoding workers]
  Worker --> Store
  Worker --> DB
```

## Main components

1. **Web frontend** — public landing/catalog pages, account area, creator portal, and restricted admin console. Keep video and account pages behind server-side authorization; the front-end age prompt alone is not an access control.
2. **Application API** — owns sessions, catalog search, subscriptions, entitlements, creator metadata, takedowns, and audit events. Enforce authorization on every protected request.
3. **Identity and age-check adapter** — connect to an age-assurance provider selected for the operating jurisdictions. Store the provider's verification result and timestamp where possible, not identity documents. Deny protected access until verification succeeds.
4. **Ingest service** — accept content only from approved rights-holders or documented sources. Create an asset record, calculate a checksum, keep the original private in quarantine, and track its source and chain of rights.
5. **Review and moderation** — require review before publication. Track performer age/identity verification, releases and consent, ownership or distribution rights, policy review, reviewer, timestamps, and decision. Support reports, evidence preservation, immediate unpublishing, and documented appeals.
6. **Transcoding pipeline** — after approval, create adaptive-bitrate HLS renditions and thumbnails in isolated workers. Scan and validate outputs, then publish them to private storage. Use a queue so ingest can recover safely after worker failures.
7. **Playback authorization** — check account status, age-check status, geography/rules, and subscription entitlement before issuing short-lived signed playback URLs or cookies. Never expose raw storage paths or public bucket access.
8. **Payments adapter** — isolate billing behind a provider interface. Confirm that any provider explicitly accepts the business category before integration. Keep card data with the processor; store only provider tokens and subscription state. Implement webhook signature checks, idempotency, cancellations, refunds, and chargeback handling.
9. **Trust and safety console** — restricted staff access with MFA, role-based permissions, immutable audit logs, reports queue, rights records, and one-action unpublish/disable controls.

## Suggested repository layout

```text
apps/
  web/                 viewer and creator web application
  admin/               restricted operations console
services/
  api/                 application API
  ingest/              source intake and asset tracking
  transcode-worker/    isolated media processing workers
packages/
  domain/              shared types and business rules
  adapters/            age, payment, storage, and email interfaces
infra/
  environments/        deployment definitions and secrets references
docs/
  policies/            retention, moderation, incident, and rights workflows
```

Keep provider-specific integrations behind interfaces so the later video sources, storage/CDN, age-assurance, and payments providers can be selected without rewriting catalog or entitlement logic.

## Core records

- `User`: account state, role, region, created/disabled timestamps.
- `AgeCheck`: user, provider reference, outcome, checked-at, expiry; avoid retaining identity documents unless there is a documented legal need and secure retention process.
- `Creator`: verified account and public profile fields.
- `Asset`: internal ID, source reference, checksum, private object key, processing state, duration, renditions, visibility.
- `RightsRecord`: asset, rights-holder, license basis, territories, term, evidence references, review state.
- `PerformerRelease`: asset/performer links, age and identity verification status, release evidence reference, reviewer and review timestamp. Keep evidence in a separate restricted vault.
- `ModerationCase`: asset/report, decision, reviewer, reason, action, timestamps, appeal state.
- `Entitlement`: user, plan, status, provider reference, renewal and cancellation timestamps.
- `AuditEvent`: actor, action, target, timestamp, and request correlation ID.

## Video lifecycle

```text
received -> quarantined -> rights and consent review -> approved -> transcoding
         -> automated output checks -> published -> suspended or removed
```

Only `published` assets appear in search or receive playback authorization. Any rights, consent, age, or safety concern moves an asset to `suspended` while staff review it. Deletion should revoke playback immediately and follow the configured evidence and retention policy for originals, derivatives, logs, and backups.

## Current development API

`server.js` is intentionally narrow: it serves the static prototype and exposes health, signup/login/logout, authenticated state read/write/delete, and per-video comment endpoints. It uses HttpOnly session cookies, hashed session tokens, password hashing with scrypt, same-origin mutation checks, request limits, and prepared SQL statements. This is suitable for local integration testing only. Production requires the PostgreSQL, age-assurance, private media, moderation, payment, and operational components described below.

## General overview feed

The home view uses a vertical, scroll-snapping discovery feed with muted visual placeholders until approved video sources are connected. The bottom menu opens separate Home, Orgasm, Create, Hook Up, and Profile views. In local development, likes and saved entries sync to the API for the signed-in account and comments are shared through the API; direct file-open mode remains browser-local. In production, the free discovery feed should return platform-approved promotional previews and teaser metadata only. Full creator content is served only after age, region, account, and creator-specific subscription checks. Store likes and comments through authenticated API endpoints with moderation/reporting controls, and do not rank unreviewed uploads into the feed.

## Security and operations baseline

- Private storage buckets, encryption in transit and at rest, short-lived signed playback access, rate limits, and secure session cookies.
- Separate production secrets from source code; use least-privilege service identities and MFA for staff.
- Validate uploads by size, type, checksum, and malware scan; process media in isolated workers with resource limits.
- Back up catalog and rights records, test restore procedures, and monitor ingest, playback failures, reports, payment webhooks, and takedown latency.
- Define retention/deletion schedules and incident response before accepting any real content.

## Build sequence

1. Confirm launch jurisdictions, business model, rights-holder/source model, and operating requirements.
2. Build the catalog, account and role model, and internal review console with sample records only.
3. Add age-check and payment adapters after selecting providers that support the intended service and regions.
4. Add private ingest, review gates, transcoding, and signed playback; test with content you own or are licensed to distribute.
5. Complete security, moderation, privacy, and operational reviews before accepting public uploads or launching.

The supplied video sources can later plug into `services/ingest/` as adapters. The platform should not ingest or publish a source until its rights, performer documentation, consent, and permitted territories are recorded and approved.
