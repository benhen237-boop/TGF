# Live Class Setup

Live classes use browser-to-browser WebRTC for real-time video and audio.
Authenticated API endpoints exchange WebRTC signaling through the application's
database. The class host's browser automatically records the composed class
media, stores five-second chunks in IndexedDB, and uploads the completed
recording to Cloudinary after the class ends. Uploads resume from the last
confirmed byte.

## Local setup

```sh
npm ci
npm run db:migrate
npm run dev
```

Apply database migrations before opening classes. Use current Chrome or Edge
over HTTPS (localhost is normally a secure context). Participants must allow
camera and microphone access. Cameras start on by default, and each participant
can stop or restart their video independently of audio. Students start muted and
the tutor can control individual microphones or mute/unmute the class. Only the
tutor can share a screen. Peer-to-peer media sends streams to connected
participants, so network and device load increase with class size.

## Board meetings

Administrators can start a Board meeting immediately or schedule it in Cameroon
time (Africa/Douala, WAT). Invitees see the meeting in the teacher dashboard;
scheduled meetings open to the host and invitees 15 minutes before the start and
close 15 minutes after the scheduled duration. The server checks invitation
status and the join window for room, media, chat, attendance, and start requests.
Invited teachers can connect and chat before the administrator starts. When the
administrator opens the room during the join window, the meeting and browser
recording start automatically. Once recording processing finishes, the private
recording is shared with invitees and the administrator; playback still requires
an authenticated, authorized account.
Administrators can move Board meetings to Trash; scheduled meetings are
cancelled and live meetings are ended first. Restoring a trashed meeting restores
its history entry, while permanently deleting that entry keeps attendance and
recording history.

Set `STUN_URL` to a public STUN service to help peers discover reachable
addresses. For mobile, cellular, and restrictive networks, configure a TURN
provider in the server environment:

```text
TURN_URLS=turn:relay.example:3478?transport=udp,turn:relay.example:3478?transport=tcp,turns:relay.example:443?transport=tcp
TURN_USERNAME=<provider-username>
TURN_CREDENTIAL=<provider-credential>
```

`TURN_URLS` is a comma-separated list; include the provider's UDP, TCP, and
TLS-on-443 endpoints when available. The server sends these ICE settings only
to authenticated live-class participants. Keep credentials server-side and
never use a `NEXT_PUBLIC_` prefix. If TURN is not configured, the application
uses STUN only, logs a warning, and shows the message "Connection may fail on
some networks"; direct connections can still work on the same local network, but
STUN alone cannot guarantee connections through strict NATs or firewalls.
Legacy `TURN_URL` is still accepted, but new deployments should use
`TURN_URLS`.

The room uses a direct peer connection per participant pair (full mesh).
Practical quality is usually limited to a small group (roughly 4-6 people
total), depending on upload bandwidth and device CPU; this media path does not
enforce that limit. A teacher-only peer topology would reduce student upload
load, but is not part of this fix. No SFU or other media service is introduced.

## Browser recording

Recording starts automatically when the class host starts the class; it does not
open a screen-sharing picker. The recording includes participant video tiles
and available microphone/remote audio. Five-second chunks are written to
IndexedDB as they are recorded. Ending or cancelling the class uses the same
finalization flow; local data is deleted only after Cloudinary and the
application server confirm success. Online events and a periodic page retry
cover browsers without Background Sync; supported browsers can continue queued
uploads through the service worker after the tab closes. Pending recordings
resume on the next classroom load in the same browser profile.

Uploads use ordered 5 MB byte ranges for one asset, so they start after class
end and are sent sequentially rather than in parallel. The server provides the
upload ticket; the page and service worker consume its provider-neutral URL,
fields, chunk size, and headers. Recording authorization, asset verification,
playback/Range handling, health checks, and deletion are centralized in
`server/recording-storage.js`, so a storage provider can be replaced there
without changing the recording UI or service worker. Reconnects retry
immediately when the page receives the browser `online` event; other failures
use exponential backoff. The tutor can also retry a queued upload from the
class page. The recordings list marks ended uploads still stuck after 24 hours
as failed, without deleting their provider-side or local data. Orphaned
IndexedDB chunks without a queue-session record are restored into the upload
queue when the tutor next opens a class page; the chunks are not deleted. The
tutor can retry from the ended class page or the teacher's **My Live Classes**
recording list in the same browser profile that holds the IndexedDB queue.
Retry also asks the server to finalize an asset already stored by the
provider. Queued chunks are retained unless the server confirms the recording
is ready; an upload conflict (HTTP 409) is only treated as success after that
server-side verification.

The application has no configured maximum recording duration or total file
size. Cloudinary documents chunked uploads for files over 100 MB, a minimum
configurable chunk size of 5 MB, and `async=true` for uploads over 20 GB; this
recording flow uses 5 MB chunks but does not enable asynchronous uploads over
20 GB. The actual per-file allowance depends on the Cloudinary account and plan.
Check the product environment's **Cloudinary Console > Settings > Account >
Usage limits** for its current maximum file size. Browser IndexedDB quota is a
separate practical limit because local chunks are retained until confirmation.
See Cloudinary's [chunked upload documentation](https://cloudinary.com/documentation/upload_images#chunked_asset_upload)
and [usage limits guidance](https://cloudinary.com/documentation/developer_onboarding_faq_usage_limits).

Playback requests return a processing/not-available message when no completed
recording is attached, and report a sanitized Cloudinary error when the provider
rejects playback. If Cloudinary reports that an action is disabled for the cloud
environment, contact Cloudinary Support to have the upload or authenticated
video delivery action re-enabled; changing the signed-upload preset is not
required.

Mobile student cameras request 1280-by-960 with no fixed aspect ratio; browsers
may select a lower supported resolution, with 640-by-480 used for adaptive
reduced quality. If the camera exposes a zoom capability, capture requests its
minimum zoom. Desktop student and teacher capture constraints are unchanged.
Participant tiles follow the video track's actual aspect ratio and use
`object-fit: contain`; orientation changes update the displayed ratio without
changing camera constraints. The canvas recording also contains each camera
frame within its recording cell rather than stretching or cropping it. Camera
hardware may not expose zoom controls, and a camera's physical field of view
still limits how wide a scene can appear.

Configure these server environment variables in Vercel for recordings:

```text
DATABASE_URL=<postgres-connection-string>
CLOUDINARY_CLOUD_NAME=<account-name>
CLOUDINARY_API_KEY=<api-key>
CLOUDINARY_API_SECRET=<api-secret>
CLOUDINARY_UPLOAD_PRESET=<upload-preset>
```

The application connects to PostgreSQL through `DATABASE_URL` using the `pg`
driver. The configured database in this checkout is Neon; Vercel is the
deployment host, not the database provider. In production, verify the
`DATABASE_URL` value under **Vercel Project Settings > Environment Variables**
and confirm each deployment environment points to its intended Neon
project/branch. Vercel's `vercel-build` runs `npm run db:migrate` before
building; the migration command must be available to the build environment,
and any migration failure stops deployment. Collaboration API requests do not
run schema migrations. For local development, run `npm run db:migrate` against
the intended local database before starting the server. Do not point a Preview
deployment at the production database unless that is explicitly intended.

The recording chunks are sent directly from the browser to the configured
recording provider; the application does not receive the chunk bodies.
`CLOUDINARY_UPLOAD_PRESET` is not used by this signed recording flow. The
application also requires `ADMIN_PASSWORD` and `SESSION_SECRET` for
authentication. Never expose server credentials with `NEXT_PUBLIC_` prefixes.
Recording uploads use signed requests to Cloudinary's video upload API with
`type=authenticated`; finalization checks the asset through the Admin API, and
playback uses a signed authenticated video download request. The recording flow
does not request strict transformations or use an upload preset. If Cloudinary
returns `action is disabled`, the code does not identify a self-service setting
that will resolve it. Confirm the account permits video uploads, Admin API
asset reads, and authenticated video delivery/download; if the provider still
returns the error, ask Cloudinary Support to check the account's feature/plan
restrictions. The upload preset mode does not affect class recordings, so do
not change it to address this error.

Existing recordings whose stored Cloudinary URL belongs to another cloud are
shown as legacy/unavailable. This is a read-only classification: it does not
delete or modify database records, Cloudinary assets, or local browser chunks.
The teacher retry flow will not treat an old-cloud URL as proof that an upload
to the current cloud succeeded.

An active administrator can test Cloudinary's Admin API credentials with
`GET /api/collaboration/admin/cloudinary-health`. It makes one harmless ping
request and returns the sanitized provider status/error. A successful ping
confirms Admin API connectivity, but does not confirm video upload or playback
permissions.

The following variables are reserved for a future live-streaming feature; they
are not used by the current application:

```text
CLOUDINARY_LIVE_STREAM_ID=<stream-id>
CLOUDINARY_LIVE_STREAM_KEY=<stream-key>
CLOUDINARY_LIVE_RTMP_URL=<rtmp-url>
CLOUDINARY_LIVE_HLS_PLAYER_URL=<player-url>
```

An active administrator can also run the read-only recording inventory with
`GET /api/collaboration/admin/recording-cleanup-preview`. It reports recording
status, Cloudinary asset checks, and video-route status, and marks possible
database cleanup candidates. This endpoint is always dry-run and never deletes
database rows, Cloudinary files, or browser chunks.

Tutors can remove a recording from their dashboard only if the server verifies
that its Cloudinary asset is missing. If the asset exists or cannot be checked,
the request is refused without deleting data. The action never deletes
Cloudinary files or local browser chunks and keeps the class session history.

Recording requires a secure context, camera/microphone permission, and browser support for
`MediaRecorder`, canvas capture, and Web Audio. Offline recording data uses
browser-managed IndexedDB quota, so long classes need sufficient local storage.
Background Sync support varies by browser; the page retry remains the fallback.

Set `NEXT_PUBLIC_LIVE_CLASS_DEBUG=true` only while diagnosing browser recording
and class-status issues; leave it `false` during normal operation.
