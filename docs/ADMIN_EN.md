# Admin dashboard guide

[Project overview](../README_EN.md) · [中文](ADMIN.md)

[Enable the dashboard](#admin) · [Separate admin port](#separate-port) · [Risk controls](#device-risk-controls) · [Daily activity](#daily-active-controllers) · [Connection quality](#connection-quality) · [Authentication](#refresh-and-authentication) · [Device data requests](#device-data-requests)

<a id="admin"></a>

## Admin dashboard

Set both `ADMIN_USERNAME` and `ADMIN_PASSWORD` in `.env`, then run `sudo docker compose up -d --no-build` again. Setting only one does not enable the dashboard. Open **`https://server-address:9099/admin`**, trust the certificate, and log in with that account.

Open **About → Server update** to check for and install a stable server release. See the [host updater setup and recovery guide](UPDATES.md#english).

| Area / control | Action |
| --- | --- |
| Top metrics | View separate online PC, mobile (iOS / Android), and Web client counts, plus today’s and yesterday’s daily active controllers; active connections are counted separately |
| Client Presence | Defaults to online PCs; switch PC/Mobile/Web; mobile clients are identified by their reported `ios` / `android` platform; combine platform, version and Online/Controlled/Offline/All filters, search IDs, sort, and paginate; platform/version options cover all reported values in the current category, with counts and pagination following the filters; Controlled counts and lists only devices currently being controlled, once per device |
| Details | Expand platform/version, current online/control durations and remote peers |
| Active Sessions → Disconnect | Confirm to disconnect the selected session; devices stay online |
| Refresh lists / Logout | Refresh manually / sign out |

Wide screens show a sidebar. On narrower screens, scroll the navigation bar horizontally to reach all pages. The navigation includes **Overview** (`/admin/overview`) for clients and active sessions, **Connection quality** (`/admin/connection-quality`) for direct and relay statistics by controller type, **Server resources** (`/admin/resources`) for host metrics, process metrics and connection limits, **Data management** (`/admin/data`) for querying, exporting and cleaning device records; **Risk controls** (`/admin/risk`) for password restrictions; **Announcements** (`/admin/announcements`) for editing and publishing announcements, **Settings** (`/admin/settings`) for refresh preferences and server connection limits, and **About** (`/admin/about`) for the server version, project description, license and project links. Each page supports direct links, reloads and browser back/forward navigation. If authentication is required, signing in opens the originally requested page. `/admin` continues to show the overview by default.

<a id="separate-port"></a>

### Separate admin port

Keep the existing `.env` during an upgrade to keep both URLs unchanged. To isolate the dashboard, use the matching `compose.yaml` from a version supporting this feature. Keep the admin credentials and add these settings to `.env`.

```dotenv
CROSSDESK_ADMIN_PORT=9100
CROSSDESK_ADMIN_BIND=127.0.0.1
```

Apply with `sudo docker compose up -d --no-build crossdesk-server`. For native installations, set the same variables in the service environment and restart the service. Restarting signaling briefly interrupts connections. Choose a port different from the signaling port. The bind address defaults to loopback and accepts a local IPv4 or IPv6 address. Invalid settings and bind failures stop startup. To restore the shared port, review your public access rules, clear `CROSSDESK_ADMIN_PORT` and restart.

| Listener | Routes |
| --- | --- |
| Original signaling port | Client WSS and public `/stats` and `/api/stats`. HTTP requests for admin pages, assets and `/api/admin/*` return 404. |
| Dedicated admin port | HTTPS dashboard, assets and admin API with the same login and CSRF checks. WebSocket upgrades are rejected. |

Both ports use the same TLS certificate. Open `https://admin-host:9100/admin` through localhost, an SSH tunnel or a restricted management network, using a hostname covered by the certificate. With a reverse proxy, point the restricted admin entry point to the new port and keep the public signaling upstream unchanged. Verify that admin login works, and that the signaling port returns 404 for `/admin` and 200 for `/stats`.

The dedicated listener has its own I/O thread, 16 connection slots and reserved capacity for management writes. Public stats and dashboard queries use separate read workers and SQLite connections. Operators can sign in, view resources and change the signaling limit even when signaling connections or handshakes reach capacity. Management writes run on the same writer as signaling state changes and must wait for the current operation. Host resource exhaustion, database stalls or load on the admin listener itself can still cause timeouts.

### Server resources and connection limits

Open **Server resources** to see host and process CPU (100% per core for the process), available and total host memory, process RSS, default IPv4 interface traffic, open file descriptors and signaling connections. On Linux, host and network metrics reflect the namespaces visible to the service. Rates require two consecutive samples. Unavailable readings appear as `—`. Only authenticated admin responses include these metrics.

Open **Settings → Change connection limit** to apply a new admission limit immediately and persist it in SQLite. Existing deployments initially use `CROSSDESK_MAX_CONNECTIONS`. **Use startup default** clears the override. The console reads back the effective limit from the running server and identifies its source as a saved override, a valid environment variable, or the built-in default when the variable is absent or invalid. It also indicates when the process file descriptor budget caps the limit. Lowering the limit preserves existing connections and pauses new admissions until usage falls below the new limit.

**Maximum allowed** tracks the process file descriptor soft limit. Click **Refresh** or enable auto-refresh to update the displayed capacity and input range without losing unsaved input. If the maximum falls to zero, admissions pause and the configured value stays intact. Once capacity returns, the lower of the configured value and the current maximum applies.

If a full shared listener prevents dashboard access, use SSH and the host's SQLite CLI against the **live, mounted database**. Replace the path and example value with the actual database and desired limit (1–65536, or 0 to restore the environment default). The maintenance loop picks up the change, normally within about five seconds, and applies the file descriptor ceiling.

```sh
sqlite3 -cmd '.timeout 3000' /var/lib/crossdesk/db/crossdesk-server.db 'UPDATE server_runtime SET max_connections=22528 WHERE id=1;'
```

### Runtime settings

Each form shows effective values and their sources. Saving persists the edited fields in SQLite. **Use startup default** clears the overrides in that group and reapplies the current startup environment or built-in defaults. Reload the page if another administrator has changed the same group.

| Page | What changes |
| --- | --- |
| Settings → Handshake limits | Global concurrency, per-IP concurrency and per-IP starts per minute apply at the next admission decision. The per-IP limits apply to sources with at least 20 failures and a failure rate above 80% in a one-minute window. |
| Settings → Authentication queue | Set total and per-source outstanding requests, starts per minute per source, and the new request timeout. Accepted jobs keep their deadlines. Increasing the timeout can extend an active restart recovery window. Worker count is set at startup. |
| Settings → ICE and TURN | Review the effective URLs by server group and their configuration source. Select **Edit addresses** (**Add address** for an empty list) to edit protocols, hosts, ports and TURN transports. Select both UDP and TCP for the same TURN host and port to publish two URLs, one for each transport. Compare the draft with the active list before saving or cancel the address edits. Expand the startup addresses when an override is active. TURN URLs in a group must use the same secret. New addresses and credential lifetimes apply at the next issuance. Known endpoints retain their deployment secrets and new endpoints use the deployment default. Coturn listener configuration remains a deployment setting. |
| Settings → Admin sessions | New sessions take the configured lifetime of 1–168 hours. The default is 8 hours. |
| Announcements → Announcement delivery | The interval applies when the next send is scheduled. |
| Data management → Automatic cleanup | Change log and audit retention, offline identity retention and the cleanup interval. Before shortening offline retention, including a reset to a lower startup default, review the eligible identity count and confirm. The next cleanup checks eligibility again. |
| Risk controls → Automatic password limits | Set source and source/destination failure limits (1–1,000 each) and initial and maximum cooldowns (1–86,400 seconds each). Existing counters and active cooldown deadlines are preserved. |

### Device risk controls

Open **Risk controls** (`/admin/risk`) to inspect controller/source-IP totals and source → destination failure counts, thresholds and remaining waits. **No destination-wide failure total or cooldown is retained.** The page refreshes every 5 seconds and supports search, filters and pagination.

- **Add restriction**: choose a controller ID or source IP, duration and optional reason. Adding the same source updates its rule. Durations range from 1 minute to 30 days, with at most 4,096 active rules. Individual IPv4/IPv6 addresses are supported.
- **Controller ID**: enter B's key-verified device ID without `C-`. This restricts B's password queries/joins, not other devices connecting to B. A legacy client's claimed `C-B` is not a verified identity and uses its source IP instead.
- **Source IP**: an explicit administrator rule restricts all password authentication from that TCP peer, including legacy login, initial key binding and signed controllers' remote-password checks. Signature login remains available. Client-supplied addresses are not trusted.
- **Clear**: clearing a controller/IP removes its manual rule, aggregate failures and all source → destination records. Clearing one pair does not clear the source total. In-flight reservations remain, but failures already computing at clear time cannot restore old counts. Controller and IP manual rules must be cleared independently.

Signature login, valid legacy reconnect credentials, existing sessions and administrator login remain unaffected. Manual rules persist; automatic counts are process-local and reset on restart. Upgrade preserves old IP rules and **removes old destination-device rules**, rather than silently converting them into controller bans.

`GET /api/admin/risk` accepts `search`, `scope=all|controller|ip|pair`, `kind=all|manual|auto` and `offset` (50 rows per page). Manual and automatic records for the same source are merged and classified as manual. `POST /api/admin/risk` requires authentication, JSON and `X-CrossDesk-CSRF` from `/api/admin/data-session`:

```json
{"action":"restrict","scope":"controller","target":"123456789","duration_seconds":3600,"reason":"Repeated password attempts"}
```

Clear with `{"action":"clear","scope":"controller","target":"123456789"}`; use `scope: "ip"` for IP rules. Pair records support only `clear`: submit the exact `scope: "pair"` and raw `target` returned by GET. Old `scope: "device"` requests are rejected. Successful actions log the administrator, action, scope and target. Rules are rechecked before enqueueing, hashing and authentication completion.

Legacy clients still share source-IP limits and can affect each other behind one NAT. Verified controllers have independent failure budgets and credential queue source quotas; explicit IP rules and global resource bounds still apply. With destination totals removed, distributed guessing through many identities needs registration limits and source-level response.

### Daily active controllers

Days follow **UTC+8**, starting at midnight regardless of the host timezone. Successful remote-session joins count toward the metric. Native controllers are deduplicated by device ID, with `C-` identities merged into the original device; Web controllers use temporary `web-*` IDs, so obtaining a new ID can count again. Login, presence, and failed authentication do not count. This measures clients, not unique people or confirmed media transmission.

Ending a session preserves that day's count. A maintenance task runs about every 5 seconds and counts confirmed sessions that span midnight into the new day. Counts survive restarts. Recovering sessions contribute to a new day only after rejoining or confirmation by both peers. Legacy recovery uses saved relationships and both peers logging in within the recovery window; this neither proves media is flowing nor grants new control permissions. Credential-aware sessions require both peers to report that the connection is alive. Unconfirmed sessions remain recovering, excluded from active connections and new daily counts until recovery or expiry.

Collection starts when the feature is enabled: earlier dates display `—`, and the first day is marked partial. Only today and yesterday are retained. Admin `/api/admin/stats` and `/api/admin/overview` expose counts and coverage in `stats.daily_active_controllers`; the public stats API keeps its existing fields.

Web and CLI temporary identities, presence and historical associations are removed on disconnect, so they leave no offline device entry. Today's and yesterday's activity contributions are preserved. Background batches clean legacy and interrupted offline temporary records.

### Connection quality

Open **Connection quality** (`/admin/connection-quality`) and select All, PC, Mobile or Web. Choose Today, Yesterday or Last 7 days (including today). Each successful join with a new `route_generation` counts once on its start date in Beijing time (UTC+8). A new join from the same device counts again. Logins, failed authentication and resumed sessions add no joins.

The controller at join time determines the category, regardless of the host or which peer reports a route first. Web covers `web-*` IDs. Native clients use the device ID without the `C-` prefix. Mobile covers iOS and Android, and PC covers other native platforms. If the platform is unavailable, the server uses the most recent daily activity category or defaults to PC. All includes CLI and unclassified joins from before the upgrade. Category counts start at upgrade time. Each rate uses only the connections in the selected group.

| Metric | Numerator | Denominator |
| --- | --- | --- |
| Overall direct rate | Connections that started direct or switched to direct later | Connections with a reported route |
| Initial direct rate | Connections whose first reported route was direct | Connections with a reported route |
| Relay-to-direct rate | Connections that switched from relay to direct | Initially relayed connections |
| Route reporting rate | Connections with a reported route | All new joins |

A zero denominator displays as `—`. The seven-day view sums counts before calculating rates. The bar includes all new connections and shows unreported routes separately. Connections that switch from relay to direct count only in the direct segment. Direct routes include LAN and IPv6 paths. Relay counts include forced TURN. Route reports alone cannot identify attempts or successes of the active UDP hole-punching algorithm.

Counters follow the first peer to report a valid route. Each connection counts as direct at most once. A switch to direct counts toward the original join date. The live session view still prefers the host’s current route. After a server restart, restored connections only update the live route.

Admin endpoints `/api/admin/stats` and `/api/admin/overview` keep the overall counts in `stats.connection_stats` and expose the categories under `by_kind.pc`, `by_kind.mobile` and `by_kind.web`. Each series includes `started_at`, `today`, `yesterday` and `last_7_days`. Each period includes `total`, `initial_direct`, `initial_relay`, `relay_to_direct` and `partial`. Periods entirely before the corresponding collection start return `null`. Public statistics omit this data.

The dashboard reads live counters from memory. The server saves changed days in a batch every five minutes and on normal shutdown. A crash can lose changes since the last successful save. SQLite retains 90 calendar days of daily aggregates without device IDs, IP addresses or individual route records.

### Refresh and authentication

On wider screens, device and session lists appear side by side with search and pagination kept visible. Each session shows its controllers pointing to the controlled device. Each controller has a direct, relay or unreported route. Sessions with some controllers recovering show the recovery count. A separate session ID appears when it differs from the device ID. Disconnecting a session ends it for all its controllers. Mobile layouts keep search and client-type selection available, group platform/version/sort controls under filters, and show compact records or cards with touch-friendly actions.

Overview, Connection quality and Server resources load once when opened and default to manual refresh. In **Settings**, enable auto-refresh and choose an interval of 5, 10, 15, 30 or 60 seconds. The browser saves this preference and shares it across tabs for the same dashboard. With auto-refresh enabled, only visible pages poll, and the overview updates displayed durations every second. Admin sessions are held in memory, expire after 8 hours by default, and require a new login after a server restart. Dashboard login cookies require HTTPS.

Admin login starts a 15-minute cooldown after 5 failures from one source IP or 20 failures across all sources within 15 minutes. Wrong usernames and passwords share these budgets. Changing usernames, cookies or connections does not reset failures, and successful logins do not clear unexpired failures. During cooldown, credentials are not verified and no session cookie is issued; the API returns `429 too_many_login_attempts`, a `Retry-After` header and JSON `retry_after` in seconds. The login page displays the wait time. Rejected requests do not extend cooldown, and existing admin sessions remain valid.

The source is the TCP peer IP; `X-Forwarded-For` and source fields in request bodies are not trusted. Users behind one NAT or reverse proxy share a source quota. Admin and device-password limits are independent. Counters are local to the server process and reset on restart; multiple instances need coordinated limits in a trusted gateway or shared store.

Transport peer IPs are used in memory for connection handling and authentication rate limits. They are not returned through the admin API, displayed in the dashboard or recorded in new signaling connection logs. The server does not query external IP geolocation services or display regional distributions. Historical logs and logs from the separate Coturn service retain their respective retention policies.

Frontend source lives in [src/admin/web](../src/admin/web), installed at `/crossdesk-server/admin` in the container. A custom `CROSSDESK_ADMIN_WEB_DIR` must also be explicitly passed through Compose's `environment` and its directory mounted. Adding it to `.env` alone does not pass it into the container. Restart the service after frontend changes to refresh its asset cache.

Upgrading requires deploying the new server binary/image and matching admin assets. Remove obsolete `CROSSDESK_GEOIP_*` variables and the unused API key from your deployment environment. Existing database files remain compatible; legacy location columns, if present, are no longer read or written.

### Device data requests

Open **Data management → Device data requests** and enter the original device ID without its `C-` prefix, plus a request reference containing no personal information, such as `REQ-2026-001`. References allow ASCII letters, digits, `-`, and `_`, up to 64 characters. An exact-ID query covers the device and its `C-` identity: presence, platform/version, association counts, today/yesterday activity, and active/recovering session counts.

Queries and JSON exports omit passwords, salts, hashes, and other device IDs. An export is a current database summary, not a full connection history or database backup: sessions include only this device's role and start time, while associations are represented by counts.

Export and cleanup require the **admin password again** and confirmation that the requester and scope have been checked. This checkbox records a manual check; the system does not prove device ownership. A public device ID or shared remote-access password alone does not establish the right to request data.

Query a preview before cleanup, select a scope, and re-enter the device ID:

- **History only:** remove presence/platform/version, historical associations involving the device or its controller identity, and its daily activity contributions. Preserve the device ID and password digest so existing access credentials remain valid.
- **History and identity:** also remove the registration, salt, and hash. The old identity becomes invalid; subsequent registration may assign a new ID. Continued use creates new records.

Both identities must be offline with no active or recovering session. Disconnecting a session does not log the device out; exit its client or close its signaling connection first. Otherwise the API returns `409 device_busy`. Cleanup is serialized with signaling writes and rechecks state and the preview version inside a transaction. Changes since the preview return `409 stale_preview`; query again. Associated in-memory subscriptions, network information, and password-change result caches are also removed without changing other devices' identities or counts.

`GET /api/admin/data-session` obtains the session CSRF token. `POST /api/admin/device-data/query|export|cleanup` requires JSON, a valid admin session, and `X-CrossDesk-CSRF`; export/cleanup also verify the admin password. Five failed password checks pause verification for one minute across all admin sessions. Parameterized SQL, transactions, and preview checks protect cleanup. Operations reject more than 10,000 related associations or sessions rather than truncating results or partially deleting. A one-second SQL execution budget causes a failed operation to roll back; query state again before retrying.

Successful queries, exports, and cleanup commit with an `admin_data_audit` entry in the same transaction. If audit writing fails, data is not returned and cleanup is not committed. Audits include time, administrator, request reference, action, scope, and deletion counts, excluding device IDs, IPs, credentials, and data snapshots. They expire according to `CROSSDESK_LOG_RETENTION_DAYS` (185 days by default). Operators manage verification materials separately using the request reference.

**Scope:** exports exclude legacy location fields, runtime subscriptions, logs, and backups. Cleanup removes matching database rows, including any legacy location fields within them, but does not scan logs, backups, snapshots, external log copies, or client-local records. Handle those copies separately when required; a successful cleanup does not mean every copy is erased. Exports download to the administrator's browser without a separate server-side export file. Verify the recipient before delivery and store downloads appropriately.
