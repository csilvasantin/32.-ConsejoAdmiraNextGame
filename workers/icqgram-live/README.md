# ICQGram Live on Cloudflare

Live no longer uses a Python connector or any computer in the fleet. The protected
Pages UI calls `/api/win95/icqgram-live/*`. Pages verifies a signed **person**
session, checks the origin of mutations, derives an opaque owner ID, and calls the
private `ICQGRAM_LIVE` service binding. Kiosk, device, guest and agent sessions
cannot access personal Telegram.

`icqgram-live` assigns one Durable Object to each owner. The pinned mtcute client
uses Telegram's WebSocket transport and precompiled Wasm. MTProto credentials
already held in Pages secrets travel only over the service binding. The browser
never receives API hashes or exported Telegram sessions.

The separate private `icqgram-session-vault` Worker writes freshly authorized
Telegram sessions to `ICQGRAM_SESSION_<OWNER>` Worker secrets. Only this small
service holds the Cloudflare writer credential. Durable Object storage contains
rate limits, session digests and send deduplication records, without session
values, phone numbers, passwords, message text or recipient identities. Logout
revokes Telegram authorization and deletes the cloud secret. Existing machine
sessions must never be imported or copied.

## Release

Create and push a rollback tag before publishing. On **Mac Studio**, or Mac Mini
when Studio is off, check out the merged release commit and run:

```sh
node tools/icqgram-live-cloud-deploy.mjs
ADMIRA_RELEASE_AGENT=SubTrinityMBP16 ADMIRA_RELEASE_MACHINE=MacStudio ./deploy.sh
```

The provisioner reads release credentials from that host's vault without printing
them, tests both Workers and the Pages authorization layer, installs the private
Workers, disables public Worker and preview URLs, and adds the production Pages
service binding while preserving existing bindings. A dedicated
`ICQGRAM_SECRET_WRITER_TOKEN` is preferred; otherwise the existing release
credential is isolated in the session-vault Worker. Keep its Cloudflare API
permissions limited and rotate it in the vault and the private Worker together.
`TELEGRAM_API_ID` and `TELEGRAM_API_HASH` remain existing Pages secrets.

Open `https://www.admira.live/windows95`, sign in, and use ICQGram → Live →
Connect. Authorize Telegram there using a **new** login; enter codes and any
two-step password only in the protected UI. Legacy remains available.

## Verification

- Run the root proxy, Win95 Live and browser tests and each Worker's Node tests.
- The runtime smoke test uses synthetic application credentials and no user
  login. A real `AUTH_KEY_UNREGISTERED` response verifies transport and Wasm; it
  does **not** prove access to a user's conversations.
- From a device without a connector, authorize Telegram and verify real dialogs
  and messages. Verify a session can be restored after the cloud client idles.
- Without web login, the UI and API must reject access. Check `/version.json`
  against the merged commit and retain the rollback tag.
- Never describe a mocked browser test or an unauthenticated screenshot as the
  production conversation E2E test.

Rollback: check out the pre-release tag on the release host and run `./deploy.sh`
with the release identity. The old UI is restored; both new Workers remain
private. Revoke any cloud Telegram sessions from the Live logout flow or from
Telegram's Devices settings when decommissioning the cloud implementation.
