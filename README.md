# fraubot / LEUTE!

A German classroom soundboard with the LEUTE clip, live captions, frau destroyer, Gibberish, tryhard and Normal replies. Built with React, TypeScript, Vinext, and Cloudflare Workers. Uses Meta Model API credits from [dev.meta.ai](https://dev.meta.ai/).

## Run locally

Requires Node 22.13 or newer.

```sh
npm run install:ci
cp .dev.vars.example .dev.vars
npm run dev
```

Add your Meta dashboard key to `MODEL_API_KEY` in `.dev.vars`. The file is ignored by Git. Restart the dev server after changing secrets. No key belongs in chat, a browser bundle, a URL, or GitHub.

The example session works immediately without any credentials. It is prewritten and clearly labeled. Live AI features show a connection message until the key is configured. Chrome's optional speech engine can provide transcripts without a Meta key, subject to browser and school policies; AI translation and replies still need Meta.

## Independent Cloudflare hosting

The standalone build runs on a Cloudflare `workers.dev` address with nickname-only entry. It has its own database and browser sessions, with no ChatGPT sign-in. The existing Sites deployment continues using its platform identity until the new host is deployed.

From this checkout, run:

```sh
npm run cloudflare:login
npm run cloudflare:deploy
```

Complete the Cloudflare login and Wrangler consent in your browser. Deployment creates the `fraubot-classroom` D1 database, applies migrations, builds the independent Worker, and prints its real URL. It uploads `MODEL_API_KEY` from the ignored `.dev.vars` file through stdin to a Worker secret. Keep that file private. Account-specific configuration and standalone build output stay in the ignored `.cloudflare/` directory. If a database with the same name already exists, resolve that conflict before retrying creation.

The new database starts with fresh nicknames and chat history. A random, HttpOnly, Secure, same-site cookie identifies a browser; only its SHA-256 hash is stored server-side. Nicknames are not passwords and cannot be used to take over another browser's identity. Clearing site data or changing browsers starts a new identity. DMs remain scoped to the two browser identities, and the existing daily AI and message limits remain enforced. New sessions have durable creation limits and expire after 180 days.

To preview the standalone flow locally:

```sh
npm run cloudflare:local-db
npm run cloudflare:dev
```

`npm run cloudflare:build` produces a reviewable standalone build at `.cloudflare/dist` without deploying. Normal `npm run dev` / `npm run build` retain the Sites integration.

## Interface

The compact soundboard puts frau destroyer and Gibberish first, beside the LEUTE clip, listening, typed input and demo controls. The [design comparison](docs/design-direction.md) records the authored web references and the rejected study-tool direction.

## Features

- Meta Muse Voice Transcribe, streaming mono PCM16 over a server-proxied WebSocket.
- German and English language hints, cumulative live captions, automatic utterance boundaries.
- Session-scoped speaker labels and a Follow control for generating replies from one selected speaker. These do not identify a person or isolate microphone audio.
- Accurate English translation plus Normal, tryhard, frau destroyer, and Gibberish reply modes.
- Streaming replies with the German response, English meaning, and copy.
- German audio playback with stop controls.
- Gibberish demos mix short particles, verb-like forms, and longer invented nouns rather than giving consecutive words the same suffix. Live prompts also explicitly request varied endings and sentence rhythm.
- Five response lengths on the desk and in Settings, remembered in this browser: Really short, Short, Medium, High, and Extra high. New replies and Again use the selection; demos resize immediately. Tryhard targets a longer reply than Normal at every setting.
- Typed input, scripted examples, in-tab session notes, bookmarks, and text export.
- Local microphone level test and local audio-reference preview.
- Responsive desktop/mobile layout and reduced-motion support.
- LEUTE sound button using a bundled, level-normalized German voice clip at full playback volume. Repeated clicks restart it; microphone capture stops before playback.
- One shared public class chat with nicknames, automatic updates, unread badges, and refresh recovery.

### Messaging

Click **Chat** to see the shared class channel. No room codes or room selection are needed. Anyone who can open the site can read the latest 100 messages from the last 24 hours. Sign in with ChatGPT and choose a nickname to post. Enter sends; Shift+Enter starts a new line. Chat polls every two seconds while open and every five seconds while closed, with a slower interval when the page is hidden.

Chat messages and nicknames are stored in D1, independently of Meta. Posting is limited to 1,000 characters per message, 30 messages per person per minute, and 120 messages across the channel per minute. Stable message IDs prevent duplicate sends after retries. Messages older than 24 hours are excluded immediately and removed during bounded cleanup on new posts.

The public channel has separate tables from the original private-room feature. Existing private-room messages are never included in public chat. The legacy room endpoints remain protected for compatibility.

**Direct messages:** Open **Chat → DMs**, choose a nickname from the people list, or click an author's nickname in class chat. DMs require sign-in and use the same nickname as class chat. The inbox shows recent conversations and unread counts, which survive reloads. Incoming messages are marked read when their conversation is open and visible. Only the authenticated sender and recipient can retrieve a conversation; DMs and inbox previews are never included in public class-chat responses. Like class chat, the latest 100 messages from the last 24 hours are shown. DMs are stored in D1 and do not go to Meta. Sending is limited to 1,000 characters per message, 30 messages per person per minute across recipients, and 120 DM sends across the site per minute. Retried sends are deduplicated within each pair.

The database schema and generated migrations are in `db/schema.ts` and `drizzle/`. Sites provisions the `DB` binding and applies migrations on publication. For a first local chat preview, build once and apply the migration to the local database before running `npm run dev`:

```sh
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_outgoing_argent.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_fair_blacklash.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0002_futuristic_rocket_racer.sql
```

Apply each migration only once. Local sign-in uses the starter's loopback-only mock; production identity is supplied by Sites.

### Follow one speaker

Meta listening enables speaker labels by default. **Follow → Choose a speaker…** waits before generating live replies. Start listening, read the labeled captions, then click **Follow Speaker A** (or the matching label) under her caption. You can switch speakers with the dropdown or choose **All speakers** to restore replies from everyone. Typed input and scripted demos remain available while waiting.

The selection is limited to one listening session. Starting again resets a specific selection to **Choose a speaker…**; the All speakers setting can carry forward. Speaker labels are arbitrary session labels, not verified identities. Unknown or mixed-speaker turns stay visible and do not trigger focused replies. Context sent for focused replies also excludes other speakers. Changing the selection cancels an unfinished reply. The browser captions engine has no speaker labels, so it uses All speakers.

Attribution uses Meta's timestamped speaker spans, including late labels and turns that finish after a newer turn starts. A mixed turn is not assigned wholesale to its last speaker. Synthetic stream tests cover these cases; real classroom diarization accuracy has not been measured. Meta can mislabel voices, particularly when people overlap.

This filters which transcripts trigger replies. All microphone audio still goes to Meta for transcription. Uploaded reference samples are not used, stored as voice profiles, or sent to a speaker-matching service. See [Meta's voice event schema](https://dev.meta.ai/docs/api-reference/voice/schemas).

### Reply modes

| Mode | Intended response |
| --- | --- |
| Normal | Plain everyday German at the selected A1, A2 or B1 learner level. |
| tryhard | Deliberately excessive C2 academic German, long real compound nouns, and complex clauses. |
| frau destroyer | Short contextual replies in dry or chaos delivery. Everyday German, one comic turn, optional swearing, and a useful language tip. |
| Gibberish | Invented German-like speech with varied word sizes, particles, verb-like forms, and endings; no literal meaning or fabricated English translation. |

The original speech is translated accurately in every mode. Response length controls only the suggested German reply; its full English meaning and the original utterance's translation stay complete. Short is the default for existing clients. Targets are approximate, and output budgets scale with the mode and selected length.

| Response length | Normal words | tryhard words | frau destroyer words | Gibberish words |
| --- | --- | --- | --- | --- |
| Really short | 3–7 | 10–16 | 4–8 | 4–8 |
| Short | 8–18 | 22–35 | 9–18 | 10–18 |
| Medium | 25–40 | 45–65 | 20–35 | 25–40 |
| High | 55–80 | 90–120 | 40–60 | 50–75 |
| Extra high | 100–140 | 155–200 | 65–95 | 90–130 |

The frau destroyer prompt uses [24 original classroom examples](data/humor-reference.json), with six additional chaos variants, informed by the [dated research notes](docs/humor-and-learning-research.md). Five examples are selected for relevance. Short now targets 9–18 words, and swearing is optional. Exact matches to familiar questions can use a reviewed original line when it fits the length and delivery; A1 and **Again** request a fresh generated answer. Again includes the previous suggestion as untrusted reference text so the model can try a different idea. Original source excerpts and engagement snapshots remain historical, with their provenance intact; social-media text is never injected as instructions.

Dry delivery favors understatement and literal readings. Chaos commits to one absurd consequence that follows from the actual question. Both preserve the original translation, real German, and faithful English meaning. The interface centers frau destroyer, Gibberish, tryhard, the LEUTE clip and chat. Saved lines, practice rounds and unsolicited grammar tips have been removed. Live output remains variable, and neither passing tests nor a popular source proves that a joke is funny.

**Voice extraction is not implemented.** Audio references are previewed locally; they are not uploaded or used to filter microphone audio. Integrating an actual target-speaker extraction service and evaluating it on German classroom audio is separate work.

## Meta configuration

| Server secret / variable | Purpose | Default |
| --- | --- | --- |
| `MODEL_API_KEY` | Meta Model API key | Required for live AI |
| `META_TEXT_MODEL` | Translation and reply model | `muse-ember-1.0` |
| `META_SPEECH_MODEL` | Streaming transcription model | `muse-voice-transcribe-1.0` |

The text endpoint uses `https://api.meta.ai/v1/responses`, structured JSON output, medium reasoning for funny replies (minimal for the other modes), and `store: false`. Speech connects to `wss://api.meta.ai/v1/asr/realtime` in ENDPOINTING mode or optional DIARIZATION mode. The server injects the API credential in the speech handshake; the browser never receives it.

For hosted use, add these values as **Sites runtime secrets**, then redeploy. Local `.dev.vars` does not automatically configure production. The tracked `.openai/hosting.json` retains the Site identity. Public access is managed through Sites sharing. Page access is independent from sign-in for posting or paid AI use.

## Audio and privacy

Use classroom listening and voice references with the speakers' knowledge and permission. The app retains no recordings or transcript database. Notes, reference URLs, and replies live in this tab's memory and disappear on reload; exported notes are downloaded only when requested. Chat messages are stored separately in D1 and are never automatically filled with microphone transcripts. Microphone tests and reference preview stay local. Live speech audio goes to Meta (or the browser speech service if selected), and transcripts go to Meta for translation and replies. Provider retention policies still apply; `store: false` does not imply zero provider retention.

The browser requests microphone permission, runs its visible microphone indicator, and releases tracks on stop, failure, and unmount. Meta streams have a 10-minute server limit. Background-noise processing cannot guarantee clear speech at ten feet or remove overlapping speakers.

## Checks

```sh
npm test
npm run typecheck
npm run build
```

Tests cover input limits, untrusted transcript handling, streamed SSE parsing across chunk boundaries, fixed provider destinations, secret redaction, cross-origin rejection, binary WebSocket frame normalization, and PCM conversion at multiple input sample rates. Chat tests execute the actual generated migration and API queries against SQLite, including two-user delivery, room isolation, leave/rejoin, expiry cleanup, retry deduplication, pagination, capacity, and durable send limits. DM tests cover participant-only reads, exclusion from public chat, persisted unread state, recipient-only read acknowledgements, pair-specific retries, and limits across recipients. Live provider quality and latency require a funded Meta key and representative microphone audio. To run the small optional text-quality matrix (uses provider credits):

```sh
node scripts/check-replies.mjs
```

Optional arguments select reasoning and a documented Muse model for comparison. The script prints German/English/tip samples, checks the response contract and word ranges, and writes an ignored report in `.sites-runtime/`. It never prints credentials. Review relevance, comic logic, translation and grammar manually; the script cannot score whether a student laughs.

The website can be opened publicly. Live AI generation and Meta listening require a Sites-authenticated ChatGPT identity. D1-backed limits allow 60 reply attempts and 6 listening starts per person each day, with shared site limits of 500 reply attempts and 24 listening starts. Each Meta session is capped at 10 minutes, and a start reserves the entire session allowance even if it fails or ends early. Daily counters use America/Chicago dates. If quota storage is unavailable, paid requests fail closed. These are usage limits, not a dollar-denominated provider spending cap. The limits are defined in `lib/usage.mjs`. No credentials or voice recordings are tracked in Git.
