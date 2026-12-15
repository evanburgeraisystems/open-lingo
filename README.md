# OpenLingo

**A free, open-source real-time AI language tutor** — your own Duolingo Max-style live voice & video roleplay coach powered by **LiveKit Agents + LiveKit Cloud**.

- **Zero external API keys needed by default** — runs on LiveKit Cloud's free starter tier (`cloud.livekit.io`, no credit card, 1,000 free agent session minutes/month + free LiveKit Inference credits).
- **Optional Gemini Live mode** — flip a switch and drop in a free-tier Gemini API key for native continuous audio + live camera object vision.
- **8 languages, Male & Female voices, 4 levels, 6 real-world scenarios + Custom Scenario** — English, Spanish, Hindi, French, Japanese, German, Italian, and Korean.
- **Full Gamified Lesson Path (Unlimited & Offline)** — 6-step interactive onboarding, **24 units & 240 progressive lessons per language (1,920 lessons & 13,440 exercises total)** from Beginner to Confident, **64 illustrated interactive audio stories**, **Hindi Devanagari / Japanese Kana / Korean Hangul Script Trainer with touch drawing canvas**, **1,536-word searchable Phrasebook**, **192-Guide Grammar Library**, **Hands-Free Audio Mode**, **Unit Legendary Gold Exams**, **Adaptive Placement Quiz**, **Mistakes Inbox**, **60-Second Match Madness**, **Shadowing Lab**, 5 Hearts, Gems, 7-day Streak calendar + Streak Freeze, Daily Quests, Weekly Leagues, and Shop.
- **Live Camera "Show Me" Mode** — hold up anything on your desk to learn its vocabulary and practice natural sentences around it.
- **Live UI Sync** — real-time red/green correction cards, `+XP` bursts, vocabulary flashcard capture, and an end-of-lesson fluency scorecard via non-blocking LiveKit Room RPCs.
- **Zero-database local persistence** — daily streak, hearts, gems, quests, completed lessons/scenarios, and an interactive Flashcard Review tab stored right in your browser (`localStorage`).

---

## Run Locally in Under 3 Minutes

### Prerequisites
- [Node.js 20+](https://nodejs.org/)
- [uv](https://docs.astral.sh/uv/getting-started/installation/) (fast Python manager)
- A free [LiveKit Cloud](https://cloud.livekit.io) account (no credit card required)

### Step 1 — Clone & get your free LiveKit Cloud keys
1. Sign up free at **[cloud.livekit.io](https://cloud.livekit.io)** and create a project.
2. Go to **Settings → Keys** and copy your:
   - `LIVEKIT_URL` (`wss://your-project.livekit.cloud`)
   - `LIVEKIT_API_KEY`
   - `LIVEKIT_API_SECRET`

### Step 2 — Add your keys
Copy the example env files and paste your 3 LiveKit values into **both**:
- `agent/.env.local` (from `agent/.env.example`)
- `web/.env.local` (from `web/.env.example`)

*(Optional)* Want **Gemini Live** native audio + continuous vision? Add `GOOGLE_API_KEY=...` to `agent/.env.local` and toggle **Gemini Live** inside the app's Settings drawer.

### Step 3 — Launch with 1 click
- **Windows:** Double-click `start.bat` (or run `.\start.bat` in PowerShell)
- **macOS / Linux:** Run `chmod +x start.sh && ./start.sh`

Your browser opens at **`http://localhost:3000`**. If your keys aren't filled in yet, OpenLingo displays a built-in **3-Step Setup Wizard** with a live connection tester!

---

## Manual Run (Developer Mode)

```bash
# Terminal 1 — Python Voice Agent
cd agent
uv sync
uv run src/agent.py download-files
uv run src/agent.py dev

# Terminal 2 — Next.js Web App
cd web
npm install
npm run dev
```

You can also use the official LiveKit CLI (`lk`) inside `agent/`:
```bash
lk agent dev
```

---

## 1-Command Deploy to LiveKit Cloud

Deploy your Python voice agent globally to LiveKit Cloud in one command:

```bash
cd agent
lk cloud auth
lk agent create
```

Then deploy `web/` to Vercel, Cloudflare, or Netlify with the same `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` environment variables.

---

## Optional: Call Your Tutor by Phone (LiveKit Phone Numbers / SIP)

OpenLingo's agent is **SIP-safe out of the box** — when you call in from a real phone, all browser-only UI RPC calls gracefully skip so voice coaching runs with zero lag or errors.

1. In [LiveKit Cloud](https://cloud.livekit.io), open **Telephony → Phone Numbers** and claim or link a SIP number.
2. Create an **Inbound Trunk** and a **Dispatch Rule** that routes incoming calls to a room (`openlingo-phone-*`).
3. Dial your number and start practicing hands-free!

---

## Project Structure

```text
open-lingo/
├── agent/              # LiveKit Agents Python voice & vision tutor
│   ├── src/
│   │   ├── agent.py        # Inference + Gemini Live modes, vision frame sampling, non-blocking RPC tools
│   │   └── scenarios.py    # 6 languages, 4 levels, 6 scenarios + custom prompt builder
│   ├── tests/              # Unit tests (pytest)
│   └── .env.example
├── web/                # Next.js light-mode Duolingo-inspired web app
│   ├── src/
│   │   ├── app/            # Pages & API routes (connection-details, setup-status, test-connection)
│   │   ├── components/     # Setup Wizard, Home/Scenarios, Live Call, Scorecard, Flashcards
│   │   └── lib/            # Contract types, localStorage persistence, Web Audio chimes
│   └── .env.example
├── shared/
│   └── contract.md     # Shared metadata & RPC JSON contract
├── start.bat           # 1-click Windows launcher
├── start.sh            # 1-click macOS/Linux launcher
└── LICENSE             # MIT
```

---

## License

MIT — see [LICENSE](./LICENSE). Built with [LiveKit Agents](https://docs.livekit.io/agents/).
