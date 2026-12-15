# OpenLingo Shared Contract

Single source of truth between the Python LiveKit agent (`agent/`) and the Next.js web frontend (`web/`). Both sides MUST match these exact field names, method names, and defaults.

---

## 1. Supported Languages (`language`)

| Code | Name | Native Name | Flag | Default Tutor Persona |
| :--- | :--- | :--- | :--- | :--- |
| `en` | English | English | 🇺🇸 | Alex (friendly, encouraging everyday coach) |
| `es` | Spanish | Español | 🇲🇽 | Sofía (warm, upbeat Mexico City local) |
| `hi` | Hindi | हिन्दी | 🇮🇳 | Aarav (warm, patient Delhi host) |
| `fr` | French | Français | 🇫🇷 | Camille (friendly, encouraging Parisian) |
| `ja` | Japanese | 日本語 | 🇯🇵 | Kenji (polite, patient Tokyo host) |
| `de` | German | Deutsch | 🇩🇪 | Lukas (clear, cheerful Berlin guide) |
| `it` | Italian | Italiano | 🇮🇹 | Marco (expressive, welcoming Milanese) |
| `ko` | Korean | 한국어 | 🇰🇷 | Mina (warm, encouraging Seoul local) |

---

## 2. Proficiency Levels (`level`)

| ID | Label | Tutor Behavior |
| :--- | :--- | :--- |
| `absolute_beginner` | Absolute Beginner | Very simple words, slow pace, short sentences, brief English clarification when learner is stuck. |
| `travel` | Travel | Practical everyday phrases for ordering, hotels, directions, and polite requests. |
| `conversational` | Conversational | Natural back-and-forth speed, light idioms, follow-up questions that invite full sentences. |
| `fluent` | Fluent | Native cadence, richer vocabulary, nuance, and subtle phrasing feedback. |

---

## 3. Scenarios (`scenarioId`)

| ID | Title | Description |
| :--- | :--- | :--- |
| `street_tacos` | Street Tacos in Mexico City | Order tacos al pastor, pick salsas, and chat with the taquero at a bustling night stand. |
| `tokyo_hotel` | Tokyo Hotel Check-In | Check into your boutique hotel, ask about luggage, breakfast hours, and neighborhood tips. |
| `parisian_cafe` | Parisian Café | Claim a sidewalk table, order espresso and pastries, and politely ask for the check. |
| `airport_customs` | Airport Customs | breeze through immigration by explaining your trip, stay length, and plans clearly. |
| `coffee_shop` | Coffee Shop Small Talk | Strike up friendly conversation with a local while waiting for your morning coffee. |
| `free_talk` | Free Talk | Open conversation on any topic—or turn on your camera for Show Me Mode object practice. |
| `custom` | Custom Scenario | Uses the learner's `customScenario` text to set the exact scene and roleplay goal. |

---

## 4. AI Modes (`aiMode`)

| Value | Label | Requirements | Vision Behavior |
| :--- | :--- | :--- | :--- |
| `inference` | LiveKit Inference (Free Default) | Only LiveKit Cloud keys (`LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`) | Samples the latest frame from the learner's camera video track on each user turn and attaches `ImageContent` to `chat_ctx`. |
| `gemini_live` | Gemini Live (Optional) | LiveKit Cloud keys + free-tier `GOOGLE_API_KEY` (or `GEMINI_API_KEY`) | Native continuous audio + live camera video inside `AgentSession` via Google `RealtimeModel`. |

If the client requests `gemini_live` while the agent does not have `GOOGLE_API_KEY` / `GEMINI_API_KEY` configured, the agent MUST fall back cleanly to `inference` without crashing and log a clear warning.

---

## 5. Session Metadata JSON (`SessionConfig`)

Passed by `web/src/app/api/connection-details/route.ts` into the LiveKit participant token metadata (and room/dispatch metadata when applicable), and read by `agent/` in `entrypoint` / `on_enter()`.

```json
{
  "language": "es",
  "level": "travel",
  "scenarioId": "street_tacos",
  "customScenario": "",
  "aiMode": "inference",
  "speechRate": "normal",
  "voiceGender": "female",
  "userName": "Learner"
}
```

### Fallback Priority on Agent Side
1. `ctx.job.metadata` (JSON string, if non-empty)
2. First non-agent remote participant's `participant.metadata` (JSON string, if non-empty)
3. `ctx.room.metadata` (JSON string, if non-empty)
4. Default SIP/fallback config: `language="es"`, `level="conversational"`, `scenarioId="free_talk"`, `aiMode=os.getenv("OPENLINGO_AI_MODE", "inference")`, `speechRate="normal"`.

---

## 6. Agent -> Frontend Non-Blocking RPC Methods

The frontend registers these 3 RPC methods on the connected LiveKit `Room` via `room.registerRpcMethod(method, handler)`.
Each frontend handler MUST return `JSON.stringify({ ok: true })` immediately.
The Python agent MUST dispatch these non-blocking (e.g., `asyncio.create_task(...)`) and MUST skip cleanly if no browser/standard remote participant is connected (for example, during a LiveKit Phone Number / SIP call).

### 6.1 `openlingo.show_correction`
Called by Python `@function_tool() show_correction`.

```json
{
  "id": "corr-1710000000",
  "original": "Yo quiero dos taco por favor",
  "corrected": "Quiero dos tacos, por favor",
  "explanation": "Use plural 'tacos' after 'dos'. Dropping 'yo' sounds more natural.",
  "category": "grammar",
  "severity": "gentle",
  "timestamp": 1710000000000
}
```
- `category`: `"grammar" | "vocabulary" | "pronunciation" | "phrasing"`
- `severity`: `"gentle" | "tip" | "praise"`

### 6.2 `openlingo.save_vocab_and_xp`
Called by Python `@function_tool() save_vocab_and_xp`.

```json
{
  "id": "vocab-1710000000",
  "word": "la cuenta",
  "translation": "the check / bill",
  "pronunciation": "lah KWEN-tah",
  "example": "¿Me trae la cuenta, por favor?",
  "language": "es",
  "xpDelta": 15,
  "reason": "Natural polite phrasing!",
  "fromVision": false,
  "timestamp": 1710000000000
}
```

### 6.3 `openlingo.finish_lesson`
Called by Python `@function_tool() finish_lesson`.

```json
{
  "summary": "You smoothly ordered tacos and handled the salsa follow-up like a local.",
  "fluencyScore": 84,
  "pronunciationScore": 80,
  "vocabularyScore": 88,
  "grammarScore": 82,
  "totalXpEarned": 65,
  "strengths": ["Warm natural greeting", "Polite ordering phrases"],
  "nextFocus": "Match plural nouns after numbers.",
  "savedVocabCount": 3,
  "correctionsCount": 2,
  "scenarioId": "street_tacos",
  "language": "es",
  "level": "travel",
  "durationSeconds": 185
}
```

---

## 7. Frontend -> Agent Helper Actions

The Python agent registers `openlingo.helper_action` via `ctx.room.local_participant.register_rpc_method("openlingo.helper_action", ...)` AND also listens for reliable data packets on topic `"openlingo.helper"` as a fallback.

Payload JSON:
```json
{
  "action": "slower" | "normal_speed" | "translate_last" | "hint_phrase" | "show_me_toggle" | "end_lesson",
  "enabled": true
}
```

### Expected Agent Handling
- `slower`: Acknowledge briefly and switch to noticeably slower, extra-clear speech.
- `normal_speed`: Return to normal natural pacing.
- `translate_last`: Give the concise English translation of the tutor's last spoken message (and send a `tip` card via `openlingo.show_correction`).
- `hint_phrase`: Suggest one short, natural phrase the learner can say next (target language + English meaning) and send a `tip` card via `openlingo.show_correction`.
- `show_me_toggle`: If `enabled: true`, enthusiastically invite the learner to hold up an object to their camera; if `enabled: false`, return to normal roleplay seamlessly.
- `end_lesson`: Wrap up warmly in 1 short sentence and call `finish_lesson` to push the scorecard RPC.

---

## 8. Web API Endpoints (`web/src/app/api/`)

1. `GET /api/setup-status`
   Returns:
   ```json
   {
     "configured": true,
     "missingKeys": [],
     "livekitUrlSet": true,
     "geminiKeyAvailable": false,
     "defaultAiMode": "inference"
   }
   ```
2. `POST /api/test-connection`
   Verifies `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` against LiveKit Cloud (or validates credentials + LiveKit API reachability) and returns:
   ```json
   {
     "ok": true,
     "message": "Connected to LiveKit Cloud!",
     "latencyMs": 142
   }
   ```
3. `POST /api/connection-details`
   Body: `SessionConfig` JSON.
   Returns:
   ```json
   {
     "serverUrl": "wss://...",
     "roomName": "openlingo-...",
     "participantName": "Learner",
     "participantToken": "eyJ..."
   }
   ```

---

## 9. SIP & Phone Compatibility Rules

- A remote participant is considered a SIP/phone caller if `participant.kind == rtc.ParticipantKind.PARTICIPANT_KIND_SIP`, or `participant.identity.startswith("sip_")`, or any key in `participant.attributes` starts with `"sip."`.
- When dispatching frontend RPCs, the agent selects the first remote participant that is NOT a SIP caller and NOT an agent (`PARTICIPANT_KIND_STANDARD`).
- If no such browser participant is present, the RPC helper MUST no-op cleanly without raising errors or delaying speech.
- The agent MUST NOT require explicit `agent_name` unless `OPENLINGO_AGENT_NAME` is explicitly set in `.env`, ensuring seamless auto-dispatch for both web rooms and SIP phone trunks.

---

## 10. LocalStorage Persistence Key (`openlingo_state_v1`)

```json
{
  "streak": {
    "count": 1,
    "lastActiveDate": "2026-12-14"
  },
  "totalXp": 120,
  "completedScenarios": [
    {
      "scenarioId": "street_tacos",
      "language": "es",
      "level": "travel",
      "score": 86,
      "completedAt": "2026-12-14T00:00:00.000Z"
    }
  ],
  "flashcards": [
    {
      "id": "vocab-1",
      "word": "la cuenta",
      "translation": "the check / bill",
      "pronunciation": "lah KWEN-tah",
      "example": "¿Me trae la cuenta, por favor?",
      "language": "es",
      "mastery": 1,
      "nextReviewAt": 1710000000000,
      "fromVision": false
    }
  ],
  "settings": {
    "aiMode": "inference",
    "soundEnabled": true,
    "preferredLanguage": "es",
    "preferredLevel": "travel"
  }
}
```
