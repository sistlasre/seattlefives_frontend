# Seattle Fives website
React 18, TypeScript, and Vite public website and live draft client. This app uses the real `/api` contract; it does not contain a sample-data mode, Supabase client, public account login, or admin credentials.

## Local development
Requires Node 22.12+ (or Node 24+) and npm. The build/test toolchain uses patched Vite 8 and Vitest 5 releases.

1. Run `npm ci` here.
2. Apply the backend Terraform CORS changes allowing localhost/127.0.0.1 ports 5173 and 5174.
3. Run `npm run dev` and open **http://localhost:5173** (or http://127.0.0.1:5173).

The versioned `.env.development` and `.env.production` already point to **https://h3ocuqdtx4.execute-api.us-east-1.amazonaws.com/api**. No local backend or environment-file copying is required. Both localhost and production use the **same live AWS data**; registrations and draft actions from localhost are real writes. Vite uses a fixed port and fails if 5173 is occupied instead of silently changing browser origins.

Draft views use **three-second HTTP polling** in both environments. There is no WebSocket/ticket endpoint; old `VITE_WS_URL` settings are ignored. Timers and online/visibility listeners are removed on navigation away.

## Production deployment
Vercel deployments use the root `vercel.json` to rewrite `/rules`, `/leagues/:path*` and `/draft/:path*` to `/index.html`, allowing direct links and page refreshes to reach React Router. These rules do not rewrite `/assets/*`, so missing bundles still return real 404s. Redeploy after changing this configuration; if adding another top-level application route, add its rewrite too.
Deploy this repository to **https://www.seattlefives.com** using **npm run build** and publish **dist/**. The versioned `.env.production` configures clean hosting-provider builds. Existing hosting-provider `VITE_*` variables override file settings; update any stale `VITE_API_URL`. Ignored `.env.production.local` also overrides `.env.production`. Restart Vite/rebuild after changing configuration. Vite values are public browser configuration, never credentials.

Backend CORS already allows www.seattlefives.com and admin.seattlefives.com. A provider preview URL or non-www domain is a different origin and must be explicitly added to backend `additional_origins` if used. Allow fetches to `https://h3ocuqdtx4.execute-api.us-east-1.amazonaws.com` in any hosting CSP. Configure SPA fallback to `index.html` for application routes, without rewriting missing `/assets/*` files. `npm run preview` serves the production build at http://localhost:5173 (stop the dev server first). No AWS deployment is performed by this repository.

## Routes
- `/rules`: admin-managed page title, Markdown introduction and ordered rules sections fetched from `GET /api/rules`. Uses CommonMark and GitHub-flavored Markdown (tables, task lists, strikethrough), matching admin previews. Raw HTML and unsafe URL schemes are not rendered. Displays loading, retryable errors and an empty state before rules are published.
- `/`: visible current/upcoming leagues, past seasons, and a reserved future media section.
- `/leagues/:slug`: public league details, optional configured Seattle Parks & Recreation banner, dates/locations, capacity, gender-grouped roster, registration, schedule, and results.
- `/leagues/:slug/standings`: regular-season standings with W, L, T, PF, PA and PD, also shown on the league detail page.
- `/leagues/:slug/schedule`: full weekly grid/list schedule. Standings team links add `?team_id=:id` and open that team's all-weeks list; team selection persists when switching layouts.
- `/draft`: draft entry, captain join, and public-board access.
- `/draft/join`: captain token entry.
- `/draft/captain/:inviteToken`: captain draft. `/draft/:inviteToken` remains supported for old-style captain links.
- `/draft/board/:draftId`: anonymous public board.
- `/draft/moderator/:moderatorToken`: invitation-based moderator controls.

The deployment host must serve `index.html` for SPA paths, including draft deep links. Return actual missing-asset errors for `/assets/*`; do not rewrite JS asset failures as HTML.

## Registration and privacy
Registration is account-free. First name, last initial, and the selected gender group are public; email and dynamic answers are organizer-only. The server supplies the public display name. The form explicitly explains the visibility and instructs players to contact the organizer for changes or removal.

All contract field types are implemented: text, textarea, email, tel, number, date, select, radio, checkbox, and checkbox groups. Browser validation plus custom required/allowed-option/type validation provide immediate feedback; the backend remains authoritative for schema, capacity, duplicate email, dates, and form versions.

Requests include `form_version`, `idempotency_key`, and the empty `website` honeypot. Retries of an unchanged payload reuse the key, including ambiguous network failures; changed answers or list selection get a new key. A form-version conflict preserves entered values and disables resubmission until the player refreshes and reviews the new questions. Successful registration refreshes the public lists and capacity counts; only active signups increment capacity counts.

Full leagues and tournaments keep the form available with an at-capacity notice and a “Join the waitlist” primary action (`status: waitlist`). Coed forms update this action for the selected gender, counting only active players; a zero gender limit is full. Leagues also offer a second “Join the substitute list” submit button (`status: sublist`) using the same validated answers. Registration windows and closed/past-event restrictions still apply. Confirmations reflect the returned status, and capacity conflicts preserve answers for an explicit waitlist retry. Separate Player Pool, Waitlist, and league Substitute List sections display public registrations; waitlist/substitute coed groups appear only when populated. Waiting/substitute players do not consume capacity.

The league detail schedule shows one week at a time in a horizontally scrollable grid, with naturally sorted field columns and chronological time-slot rows. It defaults to the first available week and filters the loaded games locally by week. Selecting a team highlights its game cells while keeping the entire week's schedule visible. Fields at different locations remain separate columns. The standalone detailed schedule/results view uses API query parameters for team/week filtering. Timestamps render in `America/Los_Angeles` with PST/PDT, while date-only season values remain calendar dates.

Standings are calculated by the backend, not duplicated in the browser. Only final regular-season games count. Ranking uses wins, ties, then H2H only when one team has a better series record against every other tied team. H2H is reapplied to remaining subgroups after a leader is separated, followed by PD descending. Teams equal after all criteria share a rank; alphabetical ordering is display-only. Clicking a team opens its schedule across all weeks, including any assigned playoff games.

Both schedule layouts mark playoff games and display the organizer's free-text matchup labels until actual teams are assigned. A real team can play a placeholder opponent, including in calendar feeds. Unresolved games are not included in any team's filtered schedule or calendar until that team is assigned; label text does not imply a team assignment. Deploy the standings/playoff-capable backend before this frontend; no hosting rewrite changes are needed for the new league subroute.

Selecting a team in the schedule reveals its calendar subscription URL and a **Copy subscription URL** button. Only copying is supported; there are no calendar-launch links or provider-specific integrations. If clipboard access is unavailable or denied, the URL is selected for manual copying. The absolute URL uses the configured API base and immutable league/team IDs, so renaming a team or league slug does not break subscriptions. Week filtering never changes the subscription: it includes all of that team's games with both teams, location/field, and start/end times. Subscribe to the URL in a calendar client rather than importing a one-time file. The backend caches generated feeds for a day and advertises daily refreshes, but providers control polling; changes may take 24 hours or longer to appear. Deploy the calendar-capable backend before this frontend.

## Preserved draft experience
Captain and public-board layouts are adapted from the existing `nsff_website/blind-draft` source, retaining its components/styles, tabular attributes, priority sorting, pick confirmation, queues, team cards, popovers, round-zero display, snake-turn indicator, and animated player reveal.

- Available players default to case-insensitive alphabetical name order. Explicit attribute sorts take priority; names remain the ascending tie-breaker within each group. Blind mode still hides names; open mode shows them.
- Captain available lists insert queue priority after all explicit sorts and before alphabetical names: queued players first in saved queue order, then unqueued players by name. Other roles keep their existing sorting. Coed captains can filter the queue by gender without altering its saved contents; move controls reorder matching players while keeping other genders in their original slots.
- Captain available/queue/confirmation and public-board available views hide configured attribute columns.
- Captain own-team cards/popovers show all attributes, including hidden ones. Other-team/public-board popovers show configured visible attributes.
- Drafted names appear on boards and in reveals, as in the original.
- Moderator player-list attributes remain visible as in the original moderator experience; undrafted names stay hidden in blind mode. Moderator blind-pick selection hides names and hidden columns. Manual assignment intentionally names the selected player.
- Queues contain only player IDs and persist privately on the backend under draft/captain identity, authenticated using the captain token. The same invitation restores the queue across browsers/sessions. The token is never cached in browser storage. A local draft/captain cache remains as a fallback and migrates only if no server queue exists. Writes are serialized, loading disables edits, and save failures show a warning. Separate sessions use last-successful-write semantics; reopen the draft to load another session's changes.
- The public board and captain **Rosters** tab use alphabetical captain columns and gender row sections (Female then Male, followed by other populated groups), with alphabetical names within each team/gender and empty cells for uneven teams. Captain/moderator/admin boards retain round rows.
- Moderator start/pause/resume, pick for captain, manual assignment, and undo use server actions. Undo is confirmed and restores server-recorded state, not a client approximation. Creation, CSV imports, captain management, invitations, and settings belong to the separate admin app.

**Blind presentation is a game mechanic, not a confidentiality boundary.** Player names and attributes are intentionally delivered by the API and hidden client-side. Someone inspecting network responses can read them. The backend must still authenticate and authorize every mutation.

## Draft trades
A draft admin must enable **Enable pick trading** in the separate admin app; trading defaults off. In a captain's **Board** tab, **Propose trade** selects one other captain and equal numbers of picks to give and receive. The lists exclude completed picks and the captains round, include acquired picks, and label scheduled slots as **Round 3, Pick 4 (overall #20)** for an eight-captain draft. Changing a captain clears only that side's picks, preserving selections on the unchanged side. Review both sides before sending; picks remain unchanged until the recipient accepts or an admin/moderator approves.

The **Trades** tab lists everyone's pending, accepted, rejected, cancelled, and undone trades. Captain proposals show **Proposed by [captain name]**; direct manager swaps remain labelled by role. The proposing captain can **Cancel proposal** while it is pending, with a review and explicit confirmation. Cancelled proposals remain visible, change no pick ownership, and cannot later be accepted or rejected. Only that captain sees cancellation controls; withdrawing a pending offer remains possible after trading closes. Incoming proposals show a notice on any tab, with a link to review and accept/reject. Acceptance/rejection requires confirmation, and polling updates statuses. Accepted/rejected badges do not repeat attribution to the receiving captain; automatic rejection explanations remain visible. Pending proposals do not reserve picks: using or trading a selected pick automatically rejects conflicting proposals. Trading closes for completed drafts or when disabled, but history remains visible and recipients may still reject pending offers. Deploy the backend's `cancel_trade` support before the updated client.

Moderators select two captains from their Board and execute a reviewed swap immediately, without captain acceptance, or use **Approve trade** in Trades to confirm a pending captain proposal. Only admins can undo accepted trades through the admin app; completed picks are never changed. Round-based Boards are anchored to original pick slots, not team rosters. Unmade untraded slots show **—**, while unmade traded slots show **Traded to <captain name>**, pointing to the current owner after any retrades. Once used, that same cell shows the selected player's name and, if selected by a different captain, muted **Drafted by <captain name>** text below it. The player is not duplicated in the selecting captain's column. Popover attribute visibility follows the player's actual team, regardless of the Board column. Legacy snapshots without slots retain their existing rendering. The public Board and My Team remain actual team rosters. On-clock indicators reflect current ownership, even after trading is disabled. Deploy the trading backend before this client.

## Authorization and updates
Invitation capabilities are held in the active route/in-memory state and sent as `X-Draft-Token`. They are never stored in local/session storage, placed in API query strings, or logged. The token is necessarily present in an invitation URL/browser history; keep these links private, avoid third-party analytics, and rotate leaked invitations in the admin app. `Referrer-Policy: no-referrer` is set in the HTML and HTTP requests, and outbound links use `noopener noreferrer`. Deploy the equivalent response header as defense in depth. This website has no admin bearer fallback.

Draft screens fetch snapshots every three seconds and refresh on online/visibility recovery. Lower-version responses are ignored. Initial snapshots do not replay reveals; a reveal occurs only when `last_event.type` is `pick`/`assign` and its version is newer than the previous snapshot. Repeated refetches do not replay it.

Every action sends the current draft `version`. Conflicts refetch the authoritative snapshot and ask the user to review/retry rather than replaying a stale mutation. Double submission is locked while a mutation is pending. The public board cannot invoke actions.

## Validation
- `npm test`: development/production API configuration; registration payloads/all field types/validation/privacy/idempotency/form conflicts; captain blind/open and hidden-column presentation; queue persistence; multi-sort; pick confirmation/version/auth headers; round zero/snake turns; moderator status/undo; stale-version resync; polling/reveal deduplication/unmount cleanup; league listing and filtered schedules.
- `npm run lint`: ESLint, TypeScript rules, React hooks rules.
- `npm run typecheck`: strict TypeScript.
- `npm run build`: strict TypeScript plus optimized production bundle in `dist/`.
- `npm run preview`: serve the build locally.

Unit/component tests stub HTTP responses to exercise client behavior; the application itself always calls the real API. Live AWS IAM/CORS, backend concurrency, invitation revocation, and full multi-client end-to-end behavior need integration/cloud smoke tests after infrastructure is reviewed and configured.

`npm audit --omit=dev` reports zero production dependency vulnerabilities at handoff. The full development audit still reports upstream Tailwind 3 toolchain advisories (braces/selector parsing and dependent packages; no compatible patch is available). These are build-time dependencies, not browser runtime modules. Build trusted source only, keep the local dev server bound to loopback, and reevaluate a Tailwind 4 migration separately rather than using untested transitive overrides.
