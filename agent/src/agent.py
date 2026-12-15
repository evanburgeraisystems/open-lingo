"""OpenLingo — Real-time AI Language Tutor powered by LiveKit Agents + LiveKit Cloud."""

from __future__ import annotations

import asyncio
import base64
import contextlib
import json
import logging
import os
import time
from collections.abc import Iterable, Mapping
from typing import Any, Literal

from dotenv import load_dotenv
from livekit import rtc
from livekit.agents import (
    Agent,
    AgentServer,
    AgentSession,
    JobContext,
    JobProcess,
    RunContext,
    TurnHandlingOptions,
    cli,
    function_tool,
    inference,
    llm,
    room_io,
    utils,
)
from livekit.plugins import silero

try:
    from livekit.plugins import ai_coustics
except Exception:  # pragma: no cover - optional noise cancellation
    ai_coustics = None  # type: ignore[assignment]

try:
    from livekit.plugins import google
except Exception:  # pragma: no cover - optional Gemini Live plugin
    google = None  # type: ignore[assignment]

try:
    from src.scenarios import (
        DEFAULT_AI_MODE,
        SessionConfig,
        build_opening_greeting_instructions,
        build_tutor_instructions,
        get_gemini_voice,
        get_tts_voice,
        parse_session_config,
    )
except ImportError:
    from scenarios import (  # type: ignore[no-redef]
        DEFAULT_AI_MODE,
        SessionConfig,
        build_opening_greeting_instructions,
        build_tutor_instructions,
        get_gemini_voice,
        get_tts_voice,
        parse_session_config,
    )

load_dotenv(".env.local")
load_dotenv(".env")

logger = logging.getLogger("openlingo.agent")

RPC_SHOW_CORRECTION = "openlingo.show_correction"
RPC_SAVE_VOCAB_AND_XP = "openlingo.save_vocab_and_xp"
RPC_FINISH_LESSON = "openlingo.finish_lesson"
RPC_HELPER_ACTION = "openlingo.helper_action"
DATA_TOPIC_HELPER = "openlingo.helper"

VALID_CORRECTION_CATEGORIES = frozenset(
    {"grammar", "vocabulary", "pronunciation", "phrasing"}
)
VALID_CORRECTION_SEVERITIES = frozenset({"gentle", "tip", "praise"})
VALID_HELPER_ACTIONS = frozenset(
    {
        "slower",
        "normal_speed",
        "translate_last",
        "hint_phrase",
        "show_me_toggle",
        "end_lesson",
    }
)

DEFAULT_STT_MODEL = "deepgram/nova-3"
DEFAULT_LLM_MODEL = "openai/gpt-4.1-mini"
DEFAULT_GEMINI_LIVE_MODEL = "gemini-2.5-flash-native-audio-preview-12-2025"


def _has_non_empty_json_dict(raw: str | None) -> bool:
    if not raw or not isinstance(raw, str) or not raw.strip():
        return False
    try:
        parsed = json.loads(raw)
        return isinstance(parsed, dict) and len(parsed) > 0
    except (ValueError, TypeError):
        return False


def is_sip_participant(participant: Any) -> bool:
    """Return True if the participant is a SIP / LiveKit Phone Number caller."""
    if participant is None:
        return False
    kind = getattr(participant, "kind", None)
    if kind == rtc.ParticipantKind.PARTICIPANT_KIND_SIP:
        return True
    identity = str(getattr(participant, "identity", "") or "")
    if identity.startswith("sip_"):
        return True
    attributes = getattr(participant, "attributes", None) or {}
    if isinstance(attributes, Mapping):
        for key in attributes:
            if str(key).startswith("sip."):
                return True
    return False


def is_agent_participant(participant: Any) -> bool:
    """Return True if the participant is another LiveKit agent."""
    if participant is None:
        return False
    return getattr(participant, "kind", None) == rtc.ParticipantKind.PARTICIPANT_KIND_AGENT


def find_browser_participant(room: Any) -> Any | None:
    """Select the first standard browser remote participant (non-SIP, non-agent)."""
    if room is None:
        return None
    remote_participants = getattr(room, "remote_participants", None) or {}
    participants = (
        remote_participants.values()
        if isinstance(remote_participants, Mapping)
        else remote_participants
    )
    for participant in participants:
        if is_agent_participant(participant) or is_sip_participant(participant):
            continue
        return participant
    return None


def has_sip_participant(room: Any) -> bool:
    """Return True if any connected remote participant is a SIP caller."""
    if room is None:
        return False
    remote_participants = getattr(room, "remote_participants", None) or {}
    participants = (
        remote_participants.values()
        if isinstance(remote_participants, Mapping)
        else remote_participants
    )
    return any(is_sip_participant(p) for p in participants)


def resolve_session_config(
    *,
    job_metadata: str | None = None,
    remote_participants: Iterable[Any] | None = None,
    room_metadata: str | None = None,
    default_ai_mode: str | None = None,
) -> SessionConfig:
    """Resolve SessionConfig using contract priority:
    1. ctx.job.metadata
    2. First non-agent remote participant's metadata
    3. ctx.room.metadata
    4. Default SIP/fallback config
    """
    resolved_default = (
        default_ai_mode
        if default_ai_mode is not None
        else os.getenv("OPENLINGO_AI_MODE", DEFAULT_AI_MODE)
    )

    if _has_non_empty_json_dict(job_metadata):
        return parse_session_config(job_metadata, default_ai_mode=resolved_default)

    if remote_participants is not None:
        for participant in remote_participants:
            if is_agent_participant(participant):
                continue
            p_meta = getattr(participant, "metadata", None)
            if _has_non_empty_json_dict(p_meta):
                return parse_session_config(p_meta, default_ai_mode=resolved_default)

    if _has_non_empty_json_dict(room_metadata):
        return parse_session_config(room_metadata, default_ai_mode=resolved_default)

    return parse_session_config(None, default_ai_mode=resolved_default)


def resolve_effective_ai_mode(
    requested_mode: str,
    env: Mapping[str, str] | None = None,
) -> tuple[str, str | None]:
    """Resolve active AI mode and optional Gemini API key with graceful fallback."""
    env_map = env if env is not None else os.environ
    normalized = (requested_mode or DEFAULT_AI_MODE).strip().lower()
    if normalized != "gemini_live":
        return "inference", None

    api_key = (
        str(env_map.get("GOOGLE_API_KEY", "") or "").strip()
        or str(env_map.get("GEMINI_API_KEY", "") or "").strip()
    )
    if not api_key:
        logger.warning(
            "AI mode 'gemini_live' was requested, but neither GOOGLE_API_KEY nor "
            "GEMINI_API_KEY is configured. Falling back cleanly to 'inference' mode."
        )
        return "inference", None

    if google is None:
        logger.warning(
            "AI mode 'gemini_live' was requested, but livekit-plugins-google is not "
            "available. Falling back cleanly to 'inference' mode."
        )
        return "inference", None

    return "gemini_live", api_key


def parse_helper_action(
    raw_payload: str | bytes | Mapping[str, Any] | None,
) -> tuple[str | None, bool | None]:
    """Parse frontend helper action payload from RPC string or data-channel bytes."""
    if raw_payload is None:
        return None, None

    data: Any
    if isinstance(raw_payload, Mapping):
        data = raw_payload
    else:
        if isinstance(raw_payload, bytes):
            try:
                raw_text = raw_payload.decode("utf-8")
            except UnicodeDecodeError:
                return None, None
        else:
            raw_text = str(raw_payload)
        if not raw_text.strip():
            return None, None
        try:
            data = json.loads(raw_text)
        except (ValueError, TypeError):
            return None, None

    if not isinstance(data, Mapping):
        return None, None

    action = str(data.get("action", "") or "").strip().lower()
    if action not in VALID_HELPER_ACTIONS:
        return None, None

    raw_enabled = data.get("enabled")
    enabled: bool | None
    if isinstance(raw_enabled, bool):
        enabled = raw_enabled
    elif raw_enabled is None:
        enabled = None
    elif isinstance(raw_enabled, str):
        enabled = raw_enabled.strip().lower() in {"1", "true", "yes", "on"}
    else:
        enabled = bool(raw_enabled)

    return action, enabled


def _clamp_int(value: Any, low: int, high: int, default: int) -> int:
    try:
        numeric = round(float(value))
    except (ValueError, TypeError):
        return default
    return max(low, min(high, numeric))


class OpenLingoRpcBridge:
    """Non-blocking, SIP-safe dispatcher for Agent -> Frontend LiveKit RPCs."""

    def __init__(self, room: Any, *, default_timeout: float = 3.0) -> None:
        self._room = room
        self._default_timeout = default_timeout
        self._pending_tasks: set[asyncio.Task[Any]] = set()

    def dispatch(
        self,
        method: str,
        payload: dict[str, Any],
        *,
        timeout: float | None = None,
    ) -> asyncio.Task[bool] | None:
        """Fire a non-blocking RPC to the first browser participant, or no-op for SIP."""
        target = find_browser_participant(self._room)
        if target is None:
            logger.info(
                "Skipping RPC '%s': no standard browser participant connected (SIP/audio-only).",
                method,
            )
            return None

        local_participant = getattr(self._room, "local_participant", None)
        if local_participant is None:
            logger.warning("Skipping RPC '%s': local_participant unavailable.", method)
            return None

        destination_identity = str(getattr(target, "identity", ""))
        encoded = json.dumps(payload, ensure_ascii=False)
        rpc_timeout = timeout if timeout is not None else self._default_timeout

        async def _send() -> bool:
            try:
                await local_participant.perform_rpc(
                    destination_identity=destination_identity,
                    method=method,
                    payload=encoded,
                    response_timeout=rpc_timeout,
                )
                return True
            except Exception as exc:
                logger.warning(
                    "Non-blocking RPC '%s' to '%s' failed cleanly: %s",
                    method,
                    destination_identity,
                    exc,
                )
                return False

        task = asyncio.create_task(_send(), name=f"openlingo-rpc-{method}")
        self._pending_tasks.add(task)
        task.add_done_callback(self._pending_tasks.discard)
        return task

    async def flush(self) -> None:
        if self._pending_tasks:
            await asyncio.gather(*list(self._pending_tasks), return_exceptions=True)


class CameraFrameCache:
    """Caches the latest JPEG-encoded webcam frame from a remote participant for inference vision."""

    def __init__(self, *, min_encode_interval_sec: float = 0.75) -> None:
        self._min_encode_interval_sec = min_encode_interval_sec
        self._latest_data_url: str | None = None
        self._latest_timestamp: float = 0.0
        self._active_track_sid: str | None = None
        self._active_participant_identity: str | None = None
        self._stream_tasks: dict[str, asyncio.Task[None]] = {}
        self._encode_options = utils.images.EncodeOptions(
            format="JPEG",
            resize_options=utils.images.ResizeOptions(
                width=768,
                height=768,
                strategy="scale_aspect_fit",
            ),
            quality=75,
        )

    @property
    def has_frame(self) -> bool:
        return self._latest_data_url is not None

    def set_encoded_frame(self, data_url: str, *, timestamp: float | None = None) -> None:
        self._latest_data_url = data_url
        self._latest_timestamp = (
            timestamp if timestamp is not None else time.monotonic()
        )

    def clear_frame(self) -> None:
        self._latest_data_url = None
        self._latest_timestamp = 0.0

    def latest_image_content(self, *, max_age_sec: float = 20.0) -> llm.ImageContent | None:
        if not self._latest_data_url:
            return None
        if (time.monotonic() - self._latest_timestamp) > max_age_sec:
            return None
        return llm.ImageContent(image=self._latest_data_url)

    def attach_room(self, room: rtc.Room) -> None:
        """Listen for remote camera tracks and maintain the latest frame."""

        def _on_track_subscribed(
            track: rtc.Track,
            publication: rtc.RemoteTrackPublication,
            participant: rtc.RemoteParticipant,
        ) -> None:
            if is_agent_participant(participant) or is_sip_participant(participant):
                return
            if track.kind != rtc.TrackKind.KIND_VIDEO:
                return
            self._start_video_stream(track, publication, participant)

        def _on_track_unsubscribed(
            track: rtc.Track,
            publication: rtc.RemoteTrackPublication,
            participant: rtc.RemoteParticipant,
        ) -> None:
            sid = getattr(publication, "sid", None) or getattr(track, "sid", "")
            self._stop_stream(str(sid))

        def _on_participant_disconnected(participant: rtc.RemoteParticipant) -> None:
            identity = str(getattr(participant, "identity", ""))
            if identity and identity == self._active_participant_identity:
                for sid in list(self._stream_tasks.keys()):
                    self._stop_stream(sid)
                self._active_participant_identity = None
                self.clear_frame()

        room.on("track_subscribed", _on_track_subscribed)
        room.on("track_unsubscribed", _on_track_unsubscribed)
        room.on("participant_disconnected", _on_participant_disconnected)

        # Pick up any remote video track that was already subscribed before attach_room
        for participant in room.remote_participants.values():
            if is_agent_participant(participant) or is_sip_participant(participant):
                continue
            for publication in participant.track_publications.values():
                track = getattr(publication, "track", None)
                if track is not None and track.kind == rtc.TrackKind.KIND_VIDEO:
                    self._start_video_stream(track, publication, participant)

    def _start_video_stream(
        self,
        track: rtc.Track,
        publication: Any,
        participant: rtc.RemoteParticipant,
    ) -> None:
        sid = str(getattr(publication, "sid", None) or getattr(track, "sid", "video"))
        if sid in self._stream_tasks:
            return

        self._active_track_sid = sid
        self._active_participant_identity = str(getattr(participant, "identity", ""))

        async def _consume() -> None:
            video_stream = rtc.VideoStream(track)
            last_encoded = 0.0
            try:
                async for event in video_stream:
                    now = time.monotonic()
                    if (now - last_encoded) < self._min_encode_interval_sec:
                        continue
                    try:
                        jpeg_bytes = utils.images.encode(event.frame, self._encode_options)
                        b64 = base64.b64encode(jpeg_bytes).decode("ascii")
                        self.set_encoded_frame(
                            f"data:image/jpeg;base64,{b64}",
                            timestamp=now,
                        )
                        last_encoded = now
                    except Exception as exc:
                        logger.debug("Skipping video frame encode: %s", exc)
            except asyncio.CancelledError:
                pass
            except Exception as exc:
                logger.debug("Video stream '%s' ended: %s", sid, exc)
            finally:
                with contextlib.suppress(Exception):
                    await video_stream.aclose()
                if self._active_track_sid == sid:
                    self._active_track_sid = None
                    self.clear_frame()

        task = asyncio.create_task(_consume(), name=f"openlingo-camera-{sid}")
        self._stream_tasks[sid] = task

    def _stop_stream(self, sid: str) -> None:
        task = self._stream_tasks.pop(sid, None)
        if task is not None and not task.done():
            task.cancel()
        if self._active_track_sid == sid:
            self._active_track_sid = None
            self.clear_frame()

    async def aclose(self) -> None:
        tasks = list(self._stream_tasks.values())
        self._stream_tasks.clear()
        for task in tasks:
            if not task.done():
                task.cancel()
        if tasks:
            await asyncio.gather(*tasks, return_exceptions=True)
        self._active_track_sid = None
        self._active_participant_identity = None
        self.clear_frame()


class OpenLingoTutorAgent(Agent):
    """Real-time multilingual language tutor with non-blocking RPCs and Show Me vision."""

    def __init__(
        self,
        *,
        config: SessionConfig,
        rpc_bridge: OpenLingoRpcBridge,
        effective_ai_mode: str = "inference",
        camera_cache: CameraFrameCache | None = None,
    ) -> None:
        self.config = config
        self.rpc_bridge = rpc_bridge
        self.effective_ai_mode = effective_ai_mode
        self.camera_cache = camera_cache

        self.slower: bool = config.speech_rate == "slow"
        self.show_me_active: bool = False
        self.started_at: float = time.monotonic()
        self.saved_vocab_count: int = 0
        self.corrections_count: int = 0
        self.total_xp_earned: int = 0

        super().__init__(
            instructions=build_tutor_instructions(
                config,
                slower=self.slower,
                show_me_active=self.show_me_active,
            ),
        )

    async def on_user_turn_completed(
        self,
        turn_ctx: llm.ChatContext,
        new_message: llm.ChatMessage,
    ) -> None:
        """Attach the latest webcam frame in inference mode so the LLM sees held-up objects."""
        if self.effective_ai_mode != "inference" or self.camera_cache is None:
            return
        image_content = self.camera_cache.latest_image_content()
        if image_content is None:
            return
        if isinstance(new_message.content, list):
            new_message.content.append(image_content)

    @function_tool()
    async def show_correction(
        self,
        context: RunContext,
        original: str,
        corrected: str,
        explanation: str,
        category: Literal["grammar", "vocabulary", "pronunciation", "phrasing"] = "grammar",
        severity: Literal["gentle", "tip", "praise"] = "gentle",
    ) -> str:
        """Display a live correction, tip, or praise card in the learner's UI without pausing speech.

        Args:
            original: What the learner actually said (or the phrase being translated/hinted).
            corrected: The natural corrected target-language phrasing (or suggested phrase).
            explanation: Short, encouraging 1-sentence explanation in plain English.
            category: One of grammar, vocabulary, pronunciation, phrasing.
            severity: One of gentle, tip, praise.
        """
        norm_category = (
            category if category in VALID_CORRECTION_CATEGORIES else "grammar"
        )
        norm_severity = (
            severity if severity in VALID_CORRECTION_SEVERITIES else "gentle"
        )
        now_ms = int(time.time() * 1000)

        payload = {
            "id": f"corr-{now_ms}",
            "original": original.strip(),
            "corrected": corrected.strip(),
            "explanation": explanation.strip(),
            "category": norm_category,
            "severity": norm_severity,
            "timestamp": now_ms,
        }
        if norm_severity == "gentle":
            self.corrections_count += 1

        self.rpc_bridge.dispatch(RPC_SHOW_CORRECTION, payload)
        return "Correction card sent silently."

    @function_tool()
    async def save_vocab_and_xp(
        self,
        context: RunContext,
        word: str,
        translation: str,
        pronunciation: str,
        example: str,
        xp_delta: int = 15,
        reason: str = "Great natural phrasing!",
        from_vision: bool = False,
    ) -> str:
        """Save a new vocabulary flashcard and award XP to the learner silently.

        Args:
            word: Target-language word or short phrase to save.
            translation: Clear English translation.
            pronunciation: Easy phonetic pronunciation guide (e.g., 'lah KWEN-tah').
            example: Natural example sentence in the target language.
            xp_delta: XP points awarded (typically 10 to 25).
            reason: Short encouraging reason for awarding XP.
            from_vision: True when teaching an object seen via the learner's live camera.
        """
        now_ms = int(time.time() * 1000)
        clamped_xp = _clamp_int(xp_delta, 5, 100, 15)

        payload = {
            "id": f"vocab-{now_ms}",
            "word": word.strip(),
            "translation": translation.strip(),
            "pronunciation": pronunciation.strip(),
            "example": example.strip(),
            "language": self.config.language,
            "xpDelta": clamped_xp,
            "reason": reason.strip() or "Great phrasing!",
            "fromVision": bool(from_vision),
            "timestamp": now_ms,
        }
        self.saved_vocab_count += 1
        self.total_xp_earned += clamped_xp

        self.rpc_bridge.dispatch(RPC_SAVE_VOCAB_AND_XP, payload)
        return f"Saved '{word}' and awarded {clamped_xp} XP."

    @function_tool()
    async def finish_lesson(
        self,
        context: RunContext,
        summary: str,
        fluency_score: int,
        pronunciation_score: int,
        vocabulary_score: int,
        grammar_score: int,
        strengths: list[str],
        next_focus: str,
    ) -> str:
        """Complete the lesson and send the learner's final scorecard to the UI.

        Args:
            summary: Warm 1-2 sentence summary of what the learner accomplished.
            fluency_score: Fluency score from 0 to 100.
            pronunciation_score: Pronunciation score from 0 to 100.
            vocabulary_score: Vocabulary score from 0 to 100.
            grammar_score: Grammar score from 0 to 100.
            strengths: Two to three specific things the learner did well.
            next_focus: One clear, encouraging skill to focus on next time.
        """
        duration_seconds = max(1, int(time.monotonic() - self.started_at))
        cleaned_strengths = [s.strip() for s in (strengths or []) if str(s).strip()]
        if not cleaned_strengths:
            cleaned_strengths = ["Showed up and practiced speaking out loud"]

        total_xp = self.total_xp_earned if self.total_xp_earned > 0 else 25

        payload = {
            "summary": summary.strip(),
            "fluencyScore": _clamp_int(fluency_score, 0, 100, 80),
            "pronunciationScore": _clamp_int(pronunciation_score, 0, 100, 80),
            "vocabularyScore": _clamp_int(vocabulary_score, 0, 100, 80),
            "grammarScore": _clamp_int(grammar_score, 0, 100, 80),
            "totalXpEarned": total_xp,
            "strengths": cleaned_strengths,
            "nextFocus": next_focus.strip() or "Keep practicing short everyday replies.",
            "savedVocabCount": self.saved_vocab_count,
            "correctionsCount": self.corrections_count,
            "scenarioId": self.config.scenario_id,
            "language": self.config.language,
            "level": self.config.level,
            "durationSeconds": duration_seconds,
        }
        self.rpc_bridge.dispatch(RPC_FINISH_LESSON, payload)
        return "Lesson scorecard sent."

    async def apply_helper_action(
        self,
        session: AgentSession,
        action: str,
        enabled: bool | None = None,
    ) -> None:
        """Handle interactive learner toolbar actions from RPC or data channel."""
        lang_name = self.config.language_profile.name

        if action == "slower":
            self.slower = True
            await self.update_instructions(
                build_tutor_instructions(
                    self.config,
                    slower=self.slower,
                    show_me_active=self.show_me_active,
                )
            )
            session.generate_reply(
                instructions=(
                    f"Briefly reassure the learner in 1 very short, slow, clear {lang_name} "
                    "sentence that you will speak slowly now, and repeat or continue your "
                    "last simple question."
                )
            )
        elif action == "normal_speed":
            self.slower = False
            await self.update_instructions(
                build_tutor_instructions(
                    self.config,
                    slower=self.slower,
                    show_me_active=self.show_me_active,
                )
            )
            session.generate_reply(
                instructions=(
                    f"Briefly acknowledge in 1 short, natural {lang_name} sentence that you "
                    "are back to normal speed and ask a quick follow-up question."
                )
            )
        elif action == "translate_last":
            if self.config.language == "en":
                translate_instructions = (
                    "Rephrase your last spoken message in simpler, clearer plain English in "
                    "1 short sentence, call `show_correction` with `severity='tip'` and "
                    "`category='vocabulary'` showing the original phrase and simpler plain-English "
                    "meaning, then invite the learner to reply."
                )
            else:
                translate_instructions = (
                    "Give the concise English translation of your last spoken message in "
                    "1 short sentence, call `show_correction` with `severity='tip'` and "
                    "`category='vocabulary'` showing the target phrase and English meaning, "
                    "then invite the learner to reply."
                )
            session.generate_reply(instructions=translate_instructions)
        elif action == "hint_phrase":
            if self.config.language == "en":
                hint_instructions = (
                    "Suggest ONE short, natural everyday English phrase the learner can say next "
                    "along with a brief plain-English tip on how to use it, call `show_correction` "
                    "with `severity='tip'` and `category='phrasing'`, and invite them to try saying it."
                )
            elif self.config.language == "hi":
                hint_instructions = (
                    "Suggest ONE short, natural Hindi phrase the learner can say next along with "
                    "its brief English meaning, call `show_correction` with `severity='tip'` and "
                    "`category='phrasing'` (including Devanagari and clear romanized pronunciation), "
                    "and invite them to try saying it."
                )
            else:
                hint_instructions = (
                    f"Suggest ONE short, natural {lang_name} phrase the learner can say next "
                    "along with its brief English meaning, call `show_correction` with "
                    "`severity='tip'` and `category='phrasing'`, and invite them to try saying it."
                )
            session.generate_reply(instructions=hint_instructions)
        elif action == "show_me_toggle":
            self.show_me_active = bool(enabled) if enabled is not None else not self.show_me_active
            await self.update_instructions(
                build_tutor_instructions(
                    self.config,
                    slower=self.slower,
                    show_me_active=self.show_me_active,
                )
            )
            if self.show_me_active:
                session.generate_reply(
                    instructions=(
                        f"Enthusiastically invite the learner in 1 short {lang_name} sentence "
                        "to hold any everyday object up to their camera so you can teach them "
                        "what it's called."
                    )
                )
            else:
                session.generate_reply(
                    instructions=(
                        f"Smoothly transition back into the '{self.config.scenario_profile.title}' "
                        f"roleplay in 1 short {lang_name} sentence with a friendly question."
                    )
                )
        elif action == "end_lesson":
            session.generate_reply(
                instructions=(
                    "Warmly wrap up the lesson in 1 short encouraging sentence and "
                    "immediately call `finish_lesson` with honest scores, strengths, and "
                    "a next focus."
                )
            )


def build_agent_session(
    *,
    config: SessionConfig,
    effective_ai_mode: str,
    gemini_api_key: str | None,
    vad: silero.VAD,
) -> tuple[AgentSession, room_io.RoomOptions]:
    """Construct the AgentSession and RoomOptions for inference or gemini_live mode."""
    lang = config.language_profile

    noise_cancellation = None
    if ai_coustics is not None:
        try:
            noise_cancellation = ai_coustics.audio_enhancement(
                model=ai_coustics.EnhancerModel.QUAIL_VF_S
            )
        except Exception as exc:  # pragma: no cover - defensive fallback
            logger.debug("Noise cancellation unavailable, continuing without it: %s", exc)

    audio_input = room_io.AudioInputOptions(noise_cancellation=noise_cancellation)

    if effective_ai_mode == "gemini_live" and google is not None and gemini_api_key:
        gemini_model = (
            os.getenv("OPENLINGO_GEMINI_LIVE_MODEL", DEFAULT_GEMINI_LIVE_MODEL).strip()
            or DEFAULT_GEMINI_LIVE_MODEL
        )
        gemini_voice = get_gemini_voice(lang, config.voice_gender)
        realtime_llm = google.realtime.RealtimeModel(
            model=gemini_model,
            api_key=gemini_api_key,
            voice=gemini_voice,
            temperature=0.8,
        )
        session = AgentSession(
            llm=realtime_llm,
            vad=vad,
        )
        room_options = room_io.RoomOptions(
            audio_input=audio_input,
            video_input=True,
        )
        return session, room_options

    stt_model = os.getenv("OPENLINGO_STT_MODEL", DEFAULT_STT_MODEL).strip() or DEFAULT_STT_MODEL
    llm_model = os.getenv("OPENLINGO_LLM_MODEL", DEFAULT_LLM_MODEL).strip() or DEFAULT_LLM_MODEL
    tts_model = os.getenv("OPENLINGO_TTS_MODEL", lang.tts_model).strip() or lang.tts_model
    tts_voice = get_tts_voice(lang, config.voice_gender)

    tts_kwargs: dict[str, Any] = {
        "model": tts_model,
        "language": lang.tts_language,
        "fallback": ["fishaudio/s2.1-pro"],
    }
    if tts_voice:
        tts_kwargs["voice"] = tts_voice
    if tts_model.startswith("cartesia") and config.speech_rate == "slow":
        tts_kwargs["extra_kwargs"] = {"speed": 0.82}

    session = AgentSession(
        stt=inference.STT(model=stt_model, language="multi"),
        llm=inference.LLM(model=llm_model),
        tts=inference.TTS(**tts_kwargs),
        vad=vad,
        turn_handling=TurnHandlingOptions(
            turn_detection=inference.TurnDetector(local_fallback=True),
            preemptive_generation={"enabled": True},
        ),
    )
    room_options = room_io.RoomOptions(
        audio_input=audio_input,
        video_input=False,
    )
    return session, room_options


def prewarm(proc: JobProcess) -> None:
    """Preload Silero VAD once per worker process for fast cold starts."""
    proc.userdata["vad"] = silero.VAD.load()


server = AgentServer()
server.setup_fnc = prewarm

# Leave agent_name empty by default for automatic dispatch on both Web and SIP Phone Numbers.
_AGENT_NAME = os.getenv("OPENLINGO_AGENT_NAME", "").strip()


@server.rtc_session(agent_name=_AGENT_NAME)
async def entrypoint(ctx: JobContext) -> None:
    """OpenLingo LiveKit job entrypoint."""
    await ctx.connect()

    # If neither job nor room metadata carries config and no participant is present yet,
    # wait for the learner to join so we can read their token metadata.
    if (
        not _has_non_empty_json_dict(ctx.job.metadata)
        and not _has_non_empty_json_dict(ctx.room.metadata)
        and len(ctx.room.remote_participants) == 0
    ):
        await ctx.wait_for_participant()

    config = resolve_session_config(
        job_metadata=ctx.job.metadata,
        remote_participants=ctx.room.remote_participants.values(),
        room_metadata=ctx.room.metadata,
    )
    effective_ai_mode, gemini_api_key = resolve_effective_ai_mode(config.ai_mode)
    is_sip = has_sip_participant(ctx.room) and find_browser_participant(ctx.room) is None

    ctx.log_context_fields = {
        "room": ctx.room.name,
        "language": config.language,
        "level": config.level,
        "scenario": config.scenario_id,
        "ai_mode": effective_ai_mode,
        "voice_gender": config.voice_gender,
        "is_sip": str(is_sip).lower(),
    }

    try:
        await ctx.room.local_participant.set_attributes(
            {
                "openlingo.language": config.language,
                "openlingo.level": config.level,
                "openlingo.scenario": config.scenario_id,
                "openlingo.ai_mode": effective_ai_mode,
                "openlingo.voice_gender": config.voice_gender,
                "openlingo.is_sip": "true" if is_sip else "false",
            }
        )
    except Exception as exc:
        logger.warning("Could not set agent participant attributes: %s", exc)

    logger.info(
        "Starting OpenLingo session: lang=%s level=%s scenario=%s ai_mode=%s voice_gender=%s is_sip=%s",
        config.language,
        config.level,
        config.scenario_id,
        effective_ai_mode,
        config.voice_gender,
        is_sip,
    )

    vad = ctx.proc.userdata.get("vad") or silero.VAD.load()
    rpc_bridge = OpenLingoRpcBridge(ctx.room)
    camera_cache = CameraFrameCache() if effective_ai_mode == "inference" else None
    if camera_cache is not None:
        camera_cache.attach_room(ctx.room)

    tutor = OpenLingoTutorAgent(
        config=config,
        rpc_bridge=rpc_bridge,
        effective_ai_mode=effective_ai_mode,
        camera_cache=camera_cache,
    )
    session, room_options = build_agent_session(
        config=config,
        effective_ai_mode=effective_ai_mode,
        gemini_api_key=gemini_api_key,
        vad=vad,
    )

    helper_tasks: set[asyncio.Task[Any]] = set()

    def _schedule_helper(action: str, enabled: bool | None) -> None:
        task = asyncio.create_task(
            tutor.apply_helper_action(session, action, enabled),
            name=f"openlingo-helper-{action}",
        )
        helper_tasks.add(task)
        task.add_done_callback(helper_tasks.discard)

    async def _on_helper_rpc(data: rtc.RpcInvocationData) -> str:
        action, enabled = parse_helper_action(data.payload)
        if not action:
            return json.dumps({"ok": False, "error": "invalid_action"})
        _schedule_helper(action, enabled)
        return json.dumps({"ok": True, "action": action})

    ctx.room.local_participant.register_rpc_method(RPC_HELPER_ACTION, _on_helper_rpc)

    def _on_data_received(packet: rtc.DataPacket) -> None:
        if getattr(packet, "topic", None) != DATA_TOPIC_HELPER:
            return
        action, enabled = parse_helper_action(getattr(packet, "data", None))
        if action:
            _schedule_helper(action, enabled)

    ctx.room.on("data_received", _on_data_received)

    async def _cleanup() -> None:
        if camera_cache is not None:
            await camera_cache.aclose()
        await rpc_bridge.flush()
        for task in list(helper_tasks):
            if not task.done():
                task.cancel()

    ctx.add_shutdown_callback(_cleanup)

    await session.start(
        agent=tutor,
        room=ctx.room,
        room_options=room_options,
    )

    await session.generate_reply(
        instructions=build_opening_greeting_instructions(config, is_sip=is_sip)
    )


if __name__ == "__main__":
    cli.run_app(server)
