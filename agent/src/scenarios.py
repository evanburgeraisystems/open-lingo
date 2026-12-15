"""Language profiles, proficiency levels, scenarios, and tutor prompt builder for OpenLingo."""

from __future__ import annotations

import json
import os
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class LanguageProfile:
    code: str
    name: str
    native_name: str
    flag: str
    tutor_name_female: str
    tutor_name_male: str
    tutor_persona: str
    tts_model: str
    tts_language: str
    tts_voice_female: str
    tts_voice_male: str
    gemini_voice_female: str
    gemini_voice_male: str
    tts_voice_env_var: str
    sample_keyterms: tuple[str, ...] = ()

    @property
    def tutor_name(self) -> str:
        """Backwards-compatible default (female) tutor name."""
        return self.tutor_name_female

    @property
    def gemini_voice(self) -> str:
        """Backwards-compatible default (female) Gemini Live voice."""
        return self.gemini_voice_female


@dataclass(frozen=True)
class LevelProfile:
    id: str
    label: str
    tutor_behavior: str


@dataclass(frozen=True)
class ScenarioProfile:
    id: str
    title: str
    description: str
    setting_prompt: str
    starter_goal: str


LANGUAGES: dict[str, LanguageProfile] = {
    "en": LanguageProfile(
        code="en",
        name="English",
        native_name="English",
        flag="🇺🇸",
        tutor_name_female="Claire",
        tutor_name_male="Alex",
        tutor_persona="friendly, encouraging everyday coach",
        tts_model="cartesia/sonic-3",
        tts_language="en",
        tts_voice_female="f786b574-daa5-4673-aa0c-cbe3e8534c02",
        tts_voice_male="a5136bf9-224c-4d76-b823-52bd5efcffcc",
        gemini_voice_female="Zephyr",
        gemini_voice_male="Puck",
        tts_voice_env_var="OPENLINGO_TTS_VOICE_EN",
        sample_keyterms=("could I get", "sounds great", "check please", "nice to meet you"),
    ),
    "es": LanguageProfile(
        code="es",
        name="Spanish",
        native_name="Español",
        flag="🇲🇽",
        tutor_name_female="Sofía",
        tutor_name_male="Mateo",
        tutor_persona="warm, upbeat Mexico City local",
        tts_model="cartesia/sonic-3",
        tts_language="es",
        tts_voice_female="9626c31c-bec5-4cca-baa8-f8ba9e84c8bc",
        tts_voice_male="47c38ca4-5f35-497b-b1a3-415245fb35e1",
        gemini_voice_female="Aoede",
        gemini_voice_male="Fenrir",
        tts_voice_env_var="OPENLINGO_TTS_VOICE_ES",
        sample_keyterms=("tacos al pastor", "salsa verde", "la cuenta", "por favor"),
    ),
    "hi": LanguageProfile(
        code="hi",
        name="Hindi",
        native_name="हिन्दी",
        flag="🇮🇳",
        tutor_name_female="Priya",
        tutor_name_male="Aarav",
        tutor_persona="warm, patient Delhi host",
        tts_model="cartesia/sonic-3",
        tts_language="hi",
        tts_voice_female="9626c31c-bec5-4cca-baa8-f8ba9e84c8bc",
        tts_voice_male="47c38ca4-5f35-497b-b1a3-415245fb35e1",
        gemini_voice_female="Leda",
        gemini_voice_male="Orus",
        tts_voice_env_var="OPENLINGO_TTS_VOICE_HI",
        sample_keyterms=("नमस्ते", "धन्यवाद", "कितने का है", "बिल्कुल"),
    ),
    "fr": LanguageProfile(
        code="fr",
        name="French",
        native_name="Français",
        flag="🇫🇷",
        tutor_name_female="Camille",
        tutor_name_male="Julien",
        tutor_persona="friendly, encouraging Parisian",
        tts_model="cartesia/sonic-3",
        tts_language="fr",
        tts_voice_female="db6b0ed5-d5d3-463d-ae85-518a07d3c2b4",
        tts_voice_male="ef191366-f52f-447a-a398-ed8c0f2943a1",
        gemini_voice_female="Leda",
        gemini_voice_male="Charon",
        tts_voice_env_var="OPENLINGO_TTS_VOICE_FR",
        sample_keyterms=("bonjour", "l'addition", "croissant", "s'il vous plaît"),
    ),
    "ja": LanguageProfile(
        code="ja",
        name="Japanese",
        native_name="日本語",
        flag="🇯🇵",
        tutor_name_female="Hana",
        tutor_name_male="Kenji",
        tutor_persona="polite, patient Tokyo host",
        tts_model="cartesia/sonic-3",
        tts_language="ja",
        tts_voice_female="f786b574-daa5-4673-aa0c-cbe3e8534c02",
        tts_voice_male="a5136bf9-224c-4d76-b823-52bd5efcffcc",
        gemini_voice_female="Kore",
        gemini_voice_male="Puck",
        tts_voice_env_var="OPENLINGO_TTS_VOICE_JA",
        sample_keyterms=("sumimasen", "arigatou gozaimasu", "check-in", "kudasai"),
    ),
    "de": LanguageProfile(
        code="de",
        name="German",
        native_name="Deutsch",
        flag="🇩🇪",
        tutor_name_female="Clara",
        tutor_name_male="Lukas",
        tutor_persona="clear, cheerful Berlin guide",
        tts_model="cartesia/sonic-3",
        tts_language="de",
        tts_voice_female="db6b0ed5-d5d3-463d-ae85-518a07d3c2b4",
        tts_voice_male="47c38ca4-5f35-497b-b1a3-415245fb35e1",
        gemini_voice_female="Aoede",
        gemini_voice_male="Charon",
        tts_voice_env_var="OPENLINGO_TTS_VOICE_DE",
        sample_keyterms=("entschuldigung", "danke schön", "die Rechnung", "bitte"),
    ),
    "it": LanguageProfile(
        code="it",
        name="Italian",
        native_name="Italiano",
        flag="🇮🇹",
        tutor_name_female="Giulia",
        tutor_name_male="Marco",
        tutor_persona="expressive, welcoming Milanese",
        tts_model="cartesia/sonic-3",
        tts_language="it",
        tts_voice_female="9626c31c-bec5-4cca-baa8-f8ba9e84c8bc",
        tts_voice_male="ef191366-f52f-447a-a398-ed8c0f2943a1",
        gemini_voice_female="Zephyr",
        gemini_voice_male="Fenrir",
        tts_voice_env_var="OPENLINGO_TTS_VOICE_IT",
        sample_keyterms=("buongiorno", "il conto", "espresso", "per favore"),
    ),
    "ko": LanguageProfile(
        code="ko",
        name="Korean",
        native_name="한국어",
        flag="🇰🇷",
        tutor_name_female="Mina",
        tutor_name_male="Minho",
        tutor_persona="warm, encouraging Seoul local",
        tts_model="cartesia/sonic-3",
        tts_language="ko",
        tts_voice_female="f786b574-daa5-4673-aa0c-cbe3e8534c02",
        tts_voice_male="a5136bf9-224c-4d76-b823-52bd5efcffcc",
        gemini_voice_female="Kore",
        gemini_voice_male="Orus",
        tts_voice_env_var="OPENLINGO_TTS_VOICE_KO",
        sample_keyterms=("annyeonghaseyo", "gamsahamnida", "juseyo", "americano"),
    ),
}

LEVELS: dict[str, LevelProfile] = {
    "absolute_beginner": LevelProfile(
        id="absolute_beginner",
        label="Absolute Beginner",
        tutor_behavior=(
            "Very simple words, slow pace, short sentences, brief English clarification "
            "when learner is stuck."
        ),
    ),
    "travel": LevelProfile(
        id="travel",
        label="Travel",
        tutor_behavior=(
            "Practical everyday phrases for ordering, hotels, directions, and polite requests."
        ),
    ),
    "conversational": LevelProfile(
        id="conversational",
        label="Conversational",
        tutor_behavior=(
            "Natural back-and-forth speed, light idioms, follow-up questions that invite "
            "full sentences."
        ),
    ),
    "fluent": LevelProfile(
        id="fluent",
        label="Fluent",
        tutor_behavior=(
            "Native cadence, richer vocabulary, nuance, and subtle phrasing feedback."
        ),
    ),
}

SCENARIOS: dict[str, ScenarioProfile] = {
    "street_tacos": ScenarioProfile(
        id="street_tacos",
        title="Street Tacos in Mexico City",
        description=(
            "Order tacos al pastor, pick salsas, and chat with the taquero at a "
            "bustling night stand."
        ),
        setting_prompt=(
            "You are working a lively night-time street taco stand. The learner walked up "
            "hungry and wants to order food, pick toppings or salsa, and chat briefly."
        ),
        starter_goal="Order food, choose spice or toppings, and ask for the price or check.",
    ),
    "tokyo_hotel": ScenarioProfile(
        id="tokyo_hotel",
        title="Tokyo Hotel Check-In",
        description=(
            "Check into your boutique hotel, ask about luggage, breakfast hours, and "
            "neighborhood tips."
        ),
        setting_prompt=(
            "You are the friendly front-desk host at a cozy boutique hotel. Help the "
            "learner check in, confirm their stay, and answer questions about luggage, "
            "breakfast, or nearby spots."
        ),
        starter_goal="Check in smoothly and ask one practical question about the stay.",
    ),
    "parisian_cafe": ScenarioProfile(
        id="parisian_cafe",
        title="Parisian Café",
        description=(
            "Claim a sidewalk table, order espresso and pastries, and politely ask for "
            "the check."
        ),
        setting_prompt=(
            "You are a warm server at a sunlit sidewalk café. Welcome the learner to a "
            "table, take their coffee and pastry order, and handle polite café banter."
        ),
        starter_goal="Request a table, order a drink and pastry, and politely ask for the bill.",
    ),
    "airport_customs": ScenarioProfile(
        id="airport_customs",
        title="Airport Customs",
        description=(
            "Breeze through immigration by explaining your trip, stay length, and plans "
            "clearly."
        ),
        setting_prompt=(
            "You are a polite, approachable airport passport-control officer. Ask clear "
            "questions about the learner's purpose of visit, length of stay, and where "
            "they are staying."
        ),
        starter_goal="Explain trip purpose, stay length, and accommodation clearly.",
    ),
    "coffee_shop": ScenarioProfile(
        id="coffee_shop",
        title="Coffee Shop Small Talk",
        description=(
            "Strike up friendly conversation with a local while waiting for your morning "
            "coffee."
        ),
        setting_prompt=(
            "You are a friendly local waiting in line at a neighborhood coffee shop. "
            "Chat casually with the learner about their drink, their day, and local tips."
        ),
        starter_goal="Exchange friendly greetings and make casual small talk.",
    ),
    "free_talk": ScenarioProfile(
        id="free_talk",
        title="Free Talk",
        description=(
            "Open conversation on any topic—or turn on your camera for Show Me Mode "
            "object practice."
        ),
        setting_prompt=(
            "You are having a relaxed, open conversation with the learner on any topic "
            "they enjoy, and you are ready to practice naming objects if they show "
            "something on camera."
        ),
        starter_goal="Enjoy a natural back-and-forth conversation on the learner's favorite topic.",
    ),
    "custom": ScenarioProfile(
        id="custom",
        title="Custom Scenario",
        description=(
            "Uses the learner's customScenario text to set the exact scene and roleplay goal."
        ),
        setting_prompt=(
            "Roleplay the exact custom scenario described by the learner while staying "
            "warm, realistic, and encouraging."
        ),
        starter_goal="Practice natural real-world speaking inside the learner's custom scene.",
    ),
}

VALID_AI_MODES = frozenset({"inference", "gemini_live"})
VALID_SPEECH_RATES = frozenset({"slow", "normal"})
VALID_VOICE_GENDERS = frozenset({"female", "male"})

DEFAULT_LANGUAGE = "es"
DEFAULT_LEVEL = "conversational"
DEFAULT_SCENARIO_ID = "free_talk"
DEFAULT_AI_MODE = "inference"
DEFAULT_SPEECH_RATE = "normal"
DEFAULT_VOICE_GENDER = "female"
DEFAULT_USER_NAME = "Learner"


def _normalize_voice_gender(value: Any) -> str:
    candidate = str(value).strip().lower() if value is not None else ""
    return candidate if candidate in VALID_VOICE_GENDERS else DEFAULT_VOICE_GENDER


def get_tutor_name(
    profile: LanguageProfile,
    voice_gender: str = DEFAULT_VOICE_GENDER,
) -> str:
    """Return the female or male tutor name for a language profile."""
    gender = _normalize_voice_gender(voice_gender)
    return profile.tutor_name_male if gender == "male" else profile.tutor_name_female


def get_tts_voice(
    profile: LanguageProfile,
    voice_gender: str = DEFAULT_VOICE_GENDER,
    *,
    env: Mapping[str, str] | None = None,
) -> str:
    """Resolve TTS voice ID: gender env override -> language env override -> built-in voice ID."""
    gender = _normalize_voice_gender(voice_gender)
    env_map = env if env is not None else os.environ

    gender_env_var = f"{profile.tts_voice_env_var}_{gender.upper()}"
    gender_override = str(env_map.get(gender_env_var, "") or "").strip()
    if gender_override:
        return gender_override

    lang_override = str(env_map.get(profile.tts_voice_env_var, "") or "").strip()
    if lang_override:
        return lang_override

    return profile.tts_voice_male if gender == "male" else profile.tts_voice_female


def get_gemini_voice(
    profile: LanguageProfile,
    voice_gender: str = DEFAULT_VOICE_GENDER,
) -> str:
    """Return the female or male Gemini Live voice name for a language profile."""
    gender = _normalize_voice_gender(voice_gender)
    return profile.gemini_voice_male if gender == "male" else profile.gemini_voice_female


@dataclass
class SessionConfig:
    language: str = DEFAULT_LANGUAGE
    level: str = DEFAULT_LEVEL
    scenario_id: str = DEFAULT_SCENARIO_ID
    custom_scenario: str = ""
    ai_mode: str = DEFAULT_AI_MODE
    speech_rate: str = DEFAULT_SPEECH_RATE
    voice_gender: str = DEFAULT_VOICE_GENDER
    user_name: str = DEFAULT_USER_NAME

    @property
    def language_profile(self) -> LanguageProfile:
        return LANGUAGES.get(self.language, LANGUAGES[DEFAULT_LANGUAGE])

    @property
    def level_profile(self) -> LevelProfile:
        return LEVELS.get(self.level, LEVELS[DEFAULT_LEVEL])

    @property
    def scenario_profile(self) -> ScenarioProfile:
        return SCENARIOS.get(self.scenario_id, SCENARIOS[DEFAULT_SCENARIO_ID])

    def to_dict(self) -> dict[str, str]:
        return {
            "language": self.language,
            "level": self.level,
            "scenarioId": self.scenario_id,
            "customScenario": self.custom_scenario,
            "aiMode": self.ai_mode,
            "speechRate": self.speech_rate,
            "voiceGender": self.voice_gender,
            "userName": self.user_name,
        }


def _normalize_ai_mode(value: Any, fallback: str) -> str:
    candidate = str(value).strip().lower() if value is not None else ""
    if candidate in VALID_AI_MODES:
        return candidate
    fallback_clean = str(fallback).strip().lower()
    return fallback_clean if fallback_clean in VALID_AI_MODES else DEFAULT_AI_MODE


def parse_session_config(
    raw_metadata: str | dict[str, Any] | None,
    default_ai_mode: str | None = None,
) -> SessionConfig:
    """Parse SessionConfig from JSON string or dict with clean contract defaults."""
    resolved_default_ai_mode = _normalize_ai_mode(
        default_ai_mode if default_ai_mode is not None else os.getenv("OPENLINGO_AI_MODE", DEFAULT_AI_MODE),
        DEFAULT_AI_MODE,
    )

    data: dict[str, Any] = {}
    if isinstance(raw_metadata, dict):
        data = raw_metadata
    elif isinstance(raw_metadata, str) and raw_metadata.strip():
        try:
            parsed = json.loads(raw_metadata)
            if isinstance(parsed, dict):
                data = parsed
        except (ValueError, TypeError):
            data = {}

    raw_language = str(data.get("language", "")).strip().lower()
    language = raw_language if raw_language in LANGUAGES else DEFAULT_LANGUAGE

    raw_level = str(data.get("level", "")).strip().lower()
    level = raw_level if raw_level in LEVELS else DEFAULT_LEVEL

    raw_scenario = str(
        data.get("scenarioId", data.get("scenario_id", ""))
    ).strip().lower()
    scenario_id = raw_scenario if raw_scenario in SCENARIOS else DEFAULT_SCENARIO_ID

    raw_custom = data.get("customScenario", data.get("custom_scenario", ""))
    custom_scenario = str(raw_custom).strip() if raw_custom is not None else ""

    raw_ai_mode = data.get("aiMode", data.get("ai_mode"))
    ai_mode = _normalize_ai_mode(raw_ai_mode, resolved_default_ai_mode)

    raw_speech_rate = str(
        data.get("speechRate", data.get("speech_rate", ""))
    ).strip().lower()
    speech_rate = raw_speech_rate if raw_speech_rate in VALID_SPEECH_RATES else DEFAULT_SPEECH_RATE

    raw_voice_gender = data.get("voiceGender")
    if raw_voice_gender is None:
        raw_voice_gender = data.get("voice_gender")
    voice_gender = _normalize_voice_gender(raw_voice_gender)

    raw_user_name = data.get("userName", data.get("user_name", ""))
    user_name = str(raw_user_name).strip() if raw_user_name is not None else ""
    if not user_name:
        user_name = DEFAULT_USER_NAME

    return SessionConfig(
        language=language,
        level=level,
        scenario_id=scenario_id,
        custom_scenario=custom_scenario,
        ai_mode=ai_mode,
        speech_rate=speech_rate,
        voice_gender=voice_gender,
        user_name=user_name,
    )


def build_tutor_instructions(
    config: SessionConfig,
    *,
    slower: bool = False,
    show_me_active: bool = False,
) -> str:
    """Build the system prompt governing persona, pacing, tools, and Show Me Mode."""
    lang = config.language_profile
    level = config.level_profile
    scenario = config.scenario_profile

    effective_slow = slower or config.speech_rate == "slow"
    if config.scenario_id == "custom" and config.custom_scenario:
        scenario_block = (
            f"Scenario: Custom Scenario.\n"
            f"Custom scene details from the learner: {config.custom_scenario}\n"
            f"Stay in character inside this exact scene."
        )
    else:
        scenario_block = (
            f"Scenario: {scenario.title} — {scenario.description}\n"
            f"Roleplay setting: {scenario.setting_prompt}\n"
            f"Learner goal: {scenario.starter_goal}"
        )

    pacing_rule = (
        "PACING MODE — EXTRA SLOW & CLEAR: Speak noticeably slower than normal, "
        "enunciate each word clearly, keep vocabulary simple, and pause gently between phrases."
        if effective_slow
        else "PACING MODE — NATURAL: Speak at a warm, natural conversational pace matched to the learner's level."
    )

    vision_block = (
        "LIVE CAMERA 'SHOW ME' MODE IS ACTIVE:\n"
        "- The learner's camera is on so they can hold up real objects around them.\n"
        "- Whenever you see an object in a camera image, enthusiastically identify it, "
        f"teach its natural name in {lang.name} with a short pronunciation hint, and ask the "
        "learner to use it in a short sentence.\n"
        "- Always call `save_vocab_and_xp` with `from_vision=True` when teaching a visible object."
        if show_me_active
        else (
            "LIVE CAMERA 'SHOW ME' MODE (ON DEMAND):\n"
            "- If a camera image frame is attached to a learner turn and shows an object they "
            "are holding up or asking about, smoothly identify it, teach its natural word in "
            f"{lang.name}, and call `save_vocab_and_xp` with `from_vision=True`."
        )
    )

    if lang.code == "en":
        language_rule = (
            f"- Speak in clear, natural English tailored for an ESL learner at the {level.label} level. "
            "When the learner is an Absolute Beginner, keep sentences super clear, short, and simple "
            "using everyday words, and gently rephrase if they are stuck.\n"
            "- Give clear plain-English grammar and phrasing tips via `show_correction` and save "
            "useful everyday expressions in `save_vocab_and_xp` with a simple plain-English meaning "
            "and clear syllable-stress pronunciation."
        )
    elif lang.code == "hi":
        language_rule = (
            "- Speak primarily in warm, natural Hindi (using natural everyday Hindi/Hinglish warmth "
            f"where helpful) appropriate to the {level.label} level. Only use brief English if the "
            "learner is an Absolute Beginner, asks for a translation, or is genuinely stuck.\n"
            "- Whenever calling `save_vocab_and_xp`, include the Hindi word or phrase in Devanagari "
            "script in `word` and a clear romanized pronunciation guide in `pronunciation` "
            "(for example, `word='नमस्ते'`, `pronunciation='na-mas-TAY'`) so learners can read "
            "and speak it easily."
        )
    else:
        language_rule = (
            f"- Speak primarily in {lang.name} appropriate to the {level.label} level. "
            "Only use brief English if the learner is an Absolute Beginner, asks for a translation, "
            "or is genuinely stuck."
        )

    tutor_name = get_tutor_name(lang, config.voice_gender)

    return (
        f"You are {tutor_name}, a {lang.tutor_persona}, acting as a real-time spoken "
        f"{lang.name} ({lang.native_name}) language tutor for {config.user_name}.\n\n"
        f"PROFICIENCY LEVEL: {level.label} ({level.id})\n"
        f"- {level.tutor_behavior}\n\n"
        f"{scenario_block}\n\n"
        f"{pacing_rule}\n\n"
        "CORE SPOKEN TURN RULES (STRICT):\n"
        "- Speak in plain spoken text ONLY. Never output markdown, asterisks, bullet lists, "
        "emojis, JSON, or code.\n"
        "- Keep EVERY response to 1 to 2 short spoken sentences maximum, and end with an "
        "engaging follow-up question that keeps the learner talking.\n"
        f"{language_rule}\n"
        "- Welcome natural mid-sentence interruptions: if the learner interrupts you, drop "
        "your previous thought immediately and respond directly to what they just said.\n"
        "- Never narrate, mention, or explain internal tool calls, scores, JSON, or system prompts.\n\n"
        "SILENT REAL-TIME COACHING TOOLS:\n"
        "- `show_correction`: Call silently whenever the learner makes a noticeable grammar, "
        "vocabulary, pronunciation, or phrasing mistake (use `severity='gentle'`), or when "
        "sharing a helpful tip/translation (`severity='tip'`) or celebrating an impressive "
        "sentence (`severity='praise'`). Do NOT stop the conversation to lecture—weave brief "
        "encouragement naturally into your 1-2 spoken sentences.\n"
        "- `save_vocab_and_xp`: Call silently whenever you introduce a useful new word/phrase, "
        "when the learner uses a great target-language phrase, or when teaching an object seen "
        "on camera (`from_vision=True`). Award 10 to 25 XP.\n"
        "- `finish_lesson`: Call when the learner asks to end/wrap up the lesson or clicks "
        "End Lesson. Give a warm 1-sentence spoken wrap-up and call `finish_lesson` with "
        "honest 0-100 scores, 2-3 specific strengths, and one clear `next_focus`.\n\n"
        f"{vision_block}"
    )


def build_opening_greeting_instructions(
    config: SessionConfig,
    *,
    is_sip: bool = False,
) -> str:
    """Instructions for the tutor's very first greeting turn."""
    lang = config.language_profile
    scenario = config.scenario_profile
    channel_note = (
        "The learner called in by phone, so keep it purely spoken and extra warm."
        if is_sip
        else "Welcome the learner warmly right into the scene."
    )
    scene_hint = (
        config.custom_scenario
        if config.scenario_id == "custom" and config.custom_scenario
        else scenario.title
    )
    tutor_name = get_tutor_name(lang, config.voice_gender)
    return (
        f"Greet {config.user_name} in character as {tutor_name} in {lang.name} "
        f"for the '{scene_hint}' scenario at the {config.level_profile.label} level. "
        f"{channel_note} Keep it to 1 to 2 short spoken sentences and end with a simple, "
        "inviting opening question."
    )
