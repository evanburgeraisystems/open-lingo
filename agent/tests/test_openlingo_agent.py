"""Unit tests for OpenLingo backend agent, scenarios, RPC contracts, SIP safety, and AI modes."""

from __future__ import annotations

import json
import logging
from types import SimpleNamespace
from typing import Any
from unittest.mock import AsyncMock, MagicMock

import pytest
from livekit import rtc
from livekit.agents import llm

from src.agent import (
    RPC_FINISH_LESSON,
    RPC_SAVE_VOCAB_AND_XP,
    RPC_SHOW_CORRECTION,
    CameraFrameCache,
    OpenLingoRpcBridge,
    OpenLingoTutorAgent,
    build_agent_session,
    find_browser_participant,
    has_sip_participant,
    is_sip_participant,
    parse_helper_action,
    resolve_effective_ai_mode,
    resolve_session_config,
)
from src.scenarios import (
    LANGUAGES,
    LEVELS,
    SCENARIOS,
    SessionConfig,
    build_opening_greeting_instructions,
    build_tutor_instructions,
    get_gemini_voice,
    get_tts_voice,
    get_tutor_name,
    parse_session_config,
)


def _make_participant(
    identity: str,
    *,
    kind: int = rtc.ParticipantKind.PARTICIPANT_KIND_STANDARD,
    metadata: str = "",
    attributes: dict[str, str] | None = None,
) -> SimpleNamespace:
    return SimpleNamespace(
        identity=identity,
        kind=kind,
        metadata=metadata,
        attributes=attributes or {},
    )


def _make_room(
    participants: list[SimpleNamespace],
    *,
    perform_rpc: AsyncMock | None = None,
) -> SimpleNamespace:
    local = SimpleNamespace(
        perform_rpc=perform_rpc or AsyncMock(return_value=json.dumps({"ok": True}))
    )
    return SimpleNamespace(
        local_participant=local,
        remote_participants={p.identity: p for p in participants},
    )


class TestScenarioCatalog:
    def test_languages_match_contract(self) -> None:
        assert set(LANGUAGES.keys()) == {"en", "es", "hi", "fr", "ja", "de", "it", "ko"}
        expected_profiles = {
            "en": (
                "English",
                "English",
                "🇺🇸",
                "Claire",
                "Alex",
                "friendly, encouraging everyday coach",
                "f786b574-daa5-4673-aa0c-cbe3e8534c02",
                "a5136bf9-224c-4d76-b823-52bd5efcffcc",
                "Zephyr",
                "Puck",
            ),
            "es": (
                "Spanish",
                "Español",
                "🇲🇽",
                "Sofía",
                "Mateo",
                "warm, upbeat Mexico City local",
                "9626c31c-bec5-4cca-baa8-f8ba9e84c8bc",
                "47c38ca4-5f35-497b-b1a3-415245fb35e1",
                "Aoede",
                "Fenrir",
            ),
            "hi": (
                "Hindi",
                "हिन्दी",
                "🇮🇳",
                "Priya",
                "Aarav",
                "warm, patient Delhi host",
                "9626c31c-bec5-4cca-baa8-f8ba9e84c8bc",
                "47c38ca4-5f35-497b-b1a3-415245fb35e1",
                "Leda",
                "Orus",
            ),
            "fr": (
                "French",
                "Français",
                "🇫🇷",
                "Camille",
                "Julien",
                "friendly, encouraging Parisian",
                "db6b0ed5-d5d3-463d-ae85-518a07d3c2b4",
                "ef191366-f52f-447a-a398-ed8c0f2943a1",
                "Leda",
                "Charon",
            ),
            "ja": (
                "Japanese",
                "日本語",
                "🇯🇵",
                "Hana",
                "Kenji",
                "polite, patient Tokyo host",
                "f786b574-daa5-4673-aa0c-cbe3e8534c02",
                "a5136bf9-224c-4d76-b823-52bd5efcffcc",
                "Kore",
                "Puck",
            ),
            "de": (
                "German",
                "Deutsch",
                "🇩🇪",
                "Clara",
                "Lukas",
                "clear, cheerful Berlin guide",
                "db6b0ed5-d5d3-463d-ae85-518a07d3c2b4",
                "47c38ca4-5f35-497b-b1a3-415245fb35e1",
                "Aoede",
                "Charon",
            ),
            "it": (
                "Italian",
                "Italiano",
                "🇮🇹",
                "Giulia",
                "Marco",
                "expressive, welcoming Milanese",
                "9626c31c-bec5-4cca-baa8-f8ba9e84c8bc",
                "ef191366-f52f-447a-a398-ed8c0f2943a1",
                "Zephyr",
                "Fenrir",
            ),
            "ko": (
                "Korean",
                "한국어",
                "🇰🇷",
                "Mina",
                "Minho",
                "warm, encouraging Seoul local",
                "f786b574-daa5-4673-aa0c-cbe3e8534c02",
                "a5136bf9-224c-4d76-b823-52bd5efcffcc",
                "Kore",
                "Orus",
            ),
        }
        from typing import get_args

        from livekit.plugins.google.realtime.api_proto import Voice

        valid_gemini_voices = set(get_args(Voice))

        for code, (
            name,
            native_name,
            flag,
            tutor_female,
            tutor_male,
            tutor_persona,
            tts_female,
            tts_male,
            gemini_female,
            gemini_male,
        ) in expected_profiles.items():
            profile = LANGUAGES[code]
            assert profile.code == code
            assert profile.name == name
            assert profile.native_name == native_name
            assert profile.flag == flag
            assert profile.tutor_name_female == tutor_female
            assert profile.tutor_name_male == tutor_male
            assert profile.tutor_name == tutor_female
            assert profile.tutor_persona == tutor_persona
            assert profile.tts_model == "cartesia/sonic-3"
            assert profile.tts_language == code
            assert profile.tts_voice_female == tts_female
            assert profile.tts_voice_male == tts_male
            assert profile.tts_voice_env_var == f"OPENLINGO_TTS_VOICE_{code.upper()}"
            assert profile.gemini_voice_female == gemini_female
            assert profile.gemini_voice_male == gemini_male
            assert profile.gemini_voice == gemini_female
            assert gemini_female in valid_gemini_voices
            assert gemini_male in valid_gemini_voices

            assert get_tutor_name(profile, "female") == tutor_female
            assert get_tutor_name(profile, "male") == tutor_male
            assert get_tts_voice(profile, "female", env={}) == tts_female
            assert get_tts_voice(profile, "male", env={}) == tts_male
            assert get_gemini_voice(profile, "female") == gemini_female
            assert get_gemini_voice(profile, "male") == gemini_male

    def test_tts_voice_env_override_precedence(self) -> None:
        es_profile = LANGUAGES["es"]
        # 1. Gender-specific env overrides language-level env and built-in voice ID
        assert (
            get_tts_voice(
                es_profile,
                "male",
                env={
                    "OPENLINGO_TTS_VOICE_ES_MALE": "custom-es-male-id",
                    "OPENLINGO_TTS_VOICE_ES": "custom-es-shared-id",
                },
            )
            == "custom-es-male-id"
        )
        # 2. Language-level env overrides built-in when gender-specific env is unset
        assert (
            get_tts_voice(
                es_profile,
                "female",
                env={
                    "OPENLINGO_TTS_VOICE_ES_MALE": "custom-es-male-id",
                    "OPENLINGO_TTS_VOICE_ES": "custom-es-shared-id",
                },
            )
            == "custom-es-shared-id"
        )
        # 3. Built-in voice ID used when neither env var is set
        assert get_tts_voice(es_profile, "female", env={}) == es_profile.tts_voice_female
        assert get_tts_voice(es_profile, "male", env={}) == es_profile.tts_voice_male

    def test_levels_match_contract(self) -> None:
        assert set(LEVELS.keys()) == {
            "absolute_beginner",
            "travel",
            "conversational",
            "fluent",
        }
        for level_id, profile in LEVELS.items():
            assert profile.id == level_id
            assert profile.label
            assert profile.tutor_behavior

    def test_scenarios_match_contract(self) -> None:
        assert set(SCENARIOS.keys()) == {
            "street_tacos",
            "tokyo_hotel",
            "parisian_cafe",
            "airport_customs",
            "coffee_shop",
            "free_talk",
            "custom",
        }
        for scenario_id, profile in SCENARIOS.items():
            assert profile.id == scenario_id
            assert profile.title
            assert profile.description
            assert profile.setting_prompt


class TestSessionConfigAndPriority:
    def test_parse_valid_camel_case_metadata(self) -> None:
        raw = json.dumps(
            {
                "language": "ja",
                "level": "travel",
                "scenarioId": "tokyo_hotel",
                "customScenario": "",
                "aiMode": "gemini_live",
                "speechRate": "slow",
                "voiceGender": "male",
                "userName": "Evan",
            }
        )
        cfg = parse_session_config(raw)
        assert cfg.language == "ja"
        assert cfg.level == "travel"
        assert cfg.scenario_id == "tokyo_hotel"
        assert cfg.ai_mode == "gemini_live"
        assert cfg.speech_rate == "slow"
        assert cfg.voice_gender == "male"
        assert cfg.user_name == "Evan"
        assert cfg.to_dict()["scenarioId"] == "tokyo_hotel"
        assert cfg.to_dict()["aiMode"] == "gemini_live"
        assert cfg.to_dict()["voiceGender"] == "male"

    def test_parse_voice_gender_variants_and_fallback(self) -> None:
        assert parse_session_config({"voiceGender": "MALE"}).voice_gender == "male"
        assert parse_session_config({"voice_gender": "  Male  "}).voice_gender == "male"
        assert parse_session_config({"voiceGender": "female"}).voice_gender == "female"
        assert parse_session_config({"voice_gender": "FEMALE"}).voice_gender == "female"
        assert parse_session_config({"voiceGender": "robot"}).voice_gender == "female"
        assert parse_session_config({"voiceGender": ""}).voice_gender == "female"
        assert parse_session_config({}).voice_gender == "female"

    def test_parse_invalid_or_empty_metadata_uses_contract_defaults(self) -> None:
        for bad in (None, "", "not-json", "[]", '{"language":"xx","level":"pro","scenarioId":"nope"}'):
            cfg = parse_session_config(bad, default_ai_mode="inference")
            assert cfg.language == "es"
            assert cfg.level == "conversational"
            assert cfg.scenario_id == "free_talk"
            assert cfg.ai_mode == "inference"
            assert cfg.speech_rate == "normal"
            assert cfg.voice_gender == "female"
            assert cfg.user_name == "Learner"

    def test_resolve_priority_job_over_participant_over_room_over_default(self) -> None:
        job_meta = json.dumps({"language": "fr", "scenarioId": "parisian_cafe"})
        part_meta = json.dumps({"language": "ja", "scenarioId": "tokyo_hotel"})
        room_meta = json.dumps({"language": "de", "scenarioId": "coffee_shop"})

        agent_part = _make_participant(
            "agent-1",
            kind=rtc.ParticipantKind.PARTICIPANT_KIND_AGENT,
            metadata=json.dumps({"language": "ko"}),
        )
        user_part = _make_participant("user-1", metadata=part_meta)

        # 1. Job metadata wins
        c1 = resolve_session_config(
            job_metadata=job_meta,
            remote_participants=[agent_part, user_part],
            room_metadata=room_meta,
        )
        assert c1.language == "fr"
        assert c1.scenario_id == "parisian_cafe"

        # 2. First non-agent remote participant wins when job metadata empty
        c2 = resolve_session_config(
            job_metadata="",
            remote_participants=[agent_part, user_part],
            room_metadata=room_meta,
        )
        assert c2.language == "ja"
        assert c2.scenario_id == "tokyo_hotel"

        # 3. Room metadata wins when job and participant metadata empty
        c3 = resolve_session_config(
            job_metadata=None,
            remote_participants=[_make_participant("sip_1234", metadata="")],
            room_metadata=room_meta,
        )
        assert c3.language == "de"
        assert c3.scenario_id == "coffee_shop"

        # 4. Fallback default when all empty
        c4 = resolve_session_config(
            job_metadata="",
            remote_participants=[],
            room_metadata="",
            default_ai_mode="inference",
        )
        assert c4.language == "es"
        assert c4.level == "conversational"
        assert c4.scenario_id == "free_talk"


class TestPromptConstraints:
    def test_prompt_enforces_short_turns_tools_interruptions_and_vision(self) -> None:
        cfg = SessionConfig(
            language="es",
            level="travel",
            scenario_id="street_tacos",
            user_name="Alex",
        )
        prompt = build_tutor_instructions(cfg, slower=True, show_me_active=True)
        assert "Sofía" in prompt
        assert "1 to 2 short spoken sentences" in prompt
        assert "follow-up question" in prompt
        assert "interruptions" in prompt.lower()
        assert "show_correction" in prompt
        assert "save_vocab_and_xp" in prompt
        assert "finish_lesson" in prompt
        assert "from_vision=True" in prompt
        assert "EXTRA SLOW" in prompt
        assert "SHOW ME" in prompt

    def test_custom_scenario_text_embedded_in_prompt(self) -> None:
        cfg_female = SessionConfig(
            language="it",
            level="conversational",
            scenario_id="custom",
            custom_scenario="Negotiating rent for an apartment in Florence",
            voice_gender="female",
        )
        prompt_female = build_tutor_instructions(cfg_female)
        assert "Giulia" in prompt_female
        assert "Negotiating rent for an apartment in Florence" in prompt_female
        greeting_female = build_opening_greeting_instructions(cfg_female, is_sip=True)
        assert "Giulia" in greeting_female
        assert "phone" in greeting_female.lower()

        cfg_male = SessionConfig(
            language="it",
            level="conversational",
            scenario_id="custom",
            custom_scenario="Negotiating rent for an apartment in Florence",
            voice_gender="male",
        )
        prompt_male = build_tutor_instructions(cfg_male)
        assert "Marco" in prompt_male
        greeting_male = build_opening_greeting_instructions(cfg_male, is_sip=True)
        assert "Marco" in greeting_male

    def test_english_and_hindi_prompt_coaching_rules(self) -> None:
        en_cfg = parse_session_config(
            json.dumps(
                {
                    "language": "en",
                    "level": "absolute_beginner",
                    "scenarioId": "coffee_shop",
                    "userName": "Priya",
                }
            )
        )
        assert en_cfg.language == "en"
        assert en_cfg.voice_gender == "female"
        en_prompt = build_tutor_instructions(en_cfg)
        assert "Claire" in en_prompt
        assert "ESL" in en_prompt
        assert "plain-English grammar and phrasing tips" in en_prompt
        assert "Absolute Beginner" in en_prompt

        en_male_cfg = parse_session_config(
            json.dumps(
                {
                    "language": "en",
                    "level": "absolute_beginner",
                    "scenarioId": "coffee_shop",
                    "voiceGender": "male",
                    "userName": "Priya",
                }
            )
        )
        assert "Alex" in build_tutor_instructions(en_male_cfg)

        hi_cfg = parse_session_config(
            json.dumps(
                {
                    "language": "hi",
                    "level": "travel",
                    "scenarioId": "free_talk",
                    "userName": "Sam",
                }
            )
        )
        assert hi_cfg.language == "hi"
        assert hi_cfg.voice_gender == "female"
        hi_prompt = build_tutor_instructions(hi_cfg)
        assert "Priya" in hi_prompt
        assert "हिन्दी" in hi_prompt
        assert "Hinglish" in hi_prompt
        assert "Devanagari" in hi_prompt
        assert "romanized pronunciation" in hi_prompt
        assert "save_vocab_and_xp" in hi_prompt

        hi_male_cfg = SessionConfig(language="hi", level="travel", voice_gender="male")
        assert "Aarav" in build_tutor_instructions(hi_male_cfg)


class TestSipDetectionAndRpcSafety:
    def test_sip_detection_all_three_contract_rules(self) -> None:
        sip_by_kind = _make_participant(
            "caller-1", kind=rtc.ParticipantKind.PARTICIPANT_KIND_SIP
        )
        sip_by_identity = _make_participant("sip_+15551234567")
        sip_by_attr = _make_participant(
            "phone-user", attributes={"sip.phoneNumber": "+15551234567"}
        )
        browser_user = _make_participant("learner-browser-1")

        assert is_sip_participant(sip_by_kind) is True
        assert is_sip_participant(sip_by_identity) is True
        assert is_sip_participant(sip_by_attr) is True
        assert is_sip_participant(browser_user) is False

        sip_only_room = _make_room([sip_by_kind, sip_by_identity])
        assert has_sip_participant(sip_only_room) is True
        assert find_browser_participant(sip_only_room) is None

        mixed_room = _make_room(
            [
                _make_participant(
                    "agent-helper", kind=rtc.ParticipantKind.PARTICIPANT_KIND_AGENT
                ),
                sip_by_attr,
                browser_user,
            ]
        )
        assert find_browser_participant(mixed_room) is browser_user

    @pytest.mark.asyncio
    async def test_rpc_bridge_skips_cleanly_on_sip_room(self) -> None:
        perform_rpc = AsyncMock()
        sip_room = _make_room(
            [_make_participant("sip_+15550001111", kind=rtc.ParticipantKind.PARTICIPANT_KIND_SIP)],
            perform_rpc=perform_rpc,
        )
        bridge = OpenLingoRpcBridge(sip_room)
        task = bridge.dispatch(RPC_SHOW_CORRECTION, {"id": "corr-1"})
        assert task is None
        perform_rpc.assert_not_awaited()

    @pytest.mark.asyncio
    async def test_rpc_bridge_is_non_blocking_and_swallows_rpc_errors(self) -> None:
        perform_rpc = AsyncMock(side_effect=RuntimeError("rpc timeout"))
        room = _make_room([_make_participant("browser-1")], perform_rpc=perform_rpc)
        bridge = OpenLingoRpcBridge(room)

        task = bridge.dispatch(RPC_SHOW_CORRECTION, {"id": "corr-err"})
        assert task is not None
        ok = await task
        assert ok is False
        perform_rpc.assert_awaited_once()


class TestFunctionToolsRpcContract:
    @pytest.mark.asyncio
    async def test_all_three_tools_emit_exact_contract_payloads(self) -> None:
        perform_rpc = AsyncMock(return_value=json.dumps({"ok": True}))
        room = _make_room([_make_participant("web-learner-1")], perform_rpc=perform_rpc)
        bridge = OpenLingoRpcBridge(room)
        cfg = SessionConfig(
            language="es",
            level="travel",
            scenario_id="street_tacos",
        )
        tutor = OpenLingoTutorAgent(config=cfg, rpc_bridge=bridge)
        fake_ctx: Any = MagicMock()

        # 1. show_correction
        res1 = await tutor.show_correction(
            fake_ctx,
            original="Yo quiero dos taco por favor",
            corrected="Quiero dos tacos, por favor",
            explanation="Use plural 'tacos' after 'dos'.",
            category="grammar",
            severity="gentle",
        )
        assert "sent" in res1.lower()

        # 2. save_vocab_and_xp
        res2 = await tutor.save_vocab_and_xp(
            fake_ctx,
            word="la cuenta",
            translation="the check / bill",
            pronunciation="lah KWEN-tah",
            example="¿Me trae la cuenta, por favor?",
            xp_delta=15,
            reason="Natural polite phrasing!",
            from_vision=True,
        )
        assert "15 XP" in res2

        # 3. finish_lesson
        res3 = await tutor.finish_lesson(
            fake_ctx,
            summary="Smooth taco ordering!",
            fluency_score=84,
            pronunciation_score=80,
            vocabulary_score=88,
            grammar_score=105,  # should clamp to 100
            strengths=["Warm natural greeting", "Polite ordering phrases"],
            next_focus="Match plural nouns after numbers.",
        )
        assert "scorecard" in res3.lower()

        await bridge.flush()
        assert perform_rpc.await_count == 3

        calls_by_method = {
            call.kwargs["method"]: json.loads(call.kwargs["payload"])
            for call in perform_rpc.await_args_list
        }

        corr = calls_by_method[RPC_SHOW_CORRECTION]
        assert set(corr.keys()) == {
            "id",
            "original",
            "corrected",
            "explanation",
            "category",
            "severity",
            "timestamp",
        }
        assert corr["id"].startswith("corr-")
        assert corr["category"] == "grammar"
        assert corr["severity"] == "gentle"

        vocab = calls_by_method[RPC_SAVE_VOCAB_AND_XP]
        assert set(vocab.keys()) == {
            "id",
            "word",
            "translation",
            "pronunciation",
            "example",
            "language",
            "xpDelta",
            "reason",
            "fromVision",
            "timestamp",
        }
        assert vocab["id"].startswith("vocab-")
        assert vocab["language"] == "es"
        assert vocab["xpDelta"] == 15
        assert vocab["fromVision"] is True

        finish = calls_by_method[RPC_FINISH_LESSON]
        assert set(finish.keys()) == {
            "summary",
            "fluencyScore",
            "pronunciationScore",
            "vocabularyScore",
            "grammarScore",
            "totalXpEarned",
            "strengths",
            "nextFocus",
            "savedVocabCount",
            "correctionsCount",
            "scenarioId",
            "language",
            "level",
            "durationSeconds",
        }
        assert finish["fluencyScore"] == 84
        assert finish["grammarScore"] == 100
        assert finish["totalXpEarned"] == 15
        assert finish["savedVocabCount"] == 1
        assert finish["correctionsCount"] == 1
        assert finish["scenarioId"] == "street_tacos"
        assert finish["language"] == "es"
        assert finish["level"] == "travel"
        assert finish["durationSeconds"] >= 1


class TestHelperActionsAndVision:
    def test_parse_helper_action_variants(self) -> None:
        assert parse_helper_action('{"action":"slower"}') == ("slower", None)
        assert parse_helper_action(b'{"action":"show_me_toggle","enabled":true}') == (
            "show_me_toggle",
            True,
        )
        assert parse_helper_action({"action": "show_me_toggle", "enabled": False}) == (
            "show_me_toggle",
            False,
        )
        assert parse_helper_action('{"action":"unknown_action"}') == (None, None)
        assert parse_helper_action("not-json") == (None, None)

    @pytest.mark.asyncio
    async def test_apply_all_helper_actions(self) -> None:
        room = _make_room([_make_participant("web-1")])
        tutor = OpenLingoTutorAgent(
            config=SessionConfig(language="fr", scenario_id="parisian_cafe"),
            rpc_bridge=OpenLingoRpcBridge(room),
        )
        mock_session = MagicMock()

        await tutor.apply_helper_action(mock_session, "slower")
        assert tutor.slower is True

        await tutor.apply_helper_action(mock_session, "normal_speed")
        assert tutor.slower is False

        await tutor.apply_helper_action(mock_session, "show_me_toggle", True)
        assert tutor.show_me_active is True

        await tutor.apply_helper_action(mock_session, "show_me_toggle", False)
        assert tutor.show_me_active is False

        await tutor.apply_helper_action(mock_session, "translate_last")
        await tutor.apply_helper_action(mock_session, "hint_phrase")
        await tutor.apply_helper_action(mock_session, "end_lesson")

        assert mock_session.generate_reply.call_count == 7

    @pytest.mark.asyncio
    async def test_helper_actions_for_english_and_hindi(self) -> None:
        room = _make_room([_make_participant("web-1")])

        en_tutor = OpenLingoTutorAgent(
            config=SessionConfig(language="en", level="absolute_beginner"),
            rpc_bridge=OpenLingoRpcBridge(room),
        )
        en_session = MagicMock()
        await en_tutor.apply_helper_action(en_session, "translate_last")
        await en_tutor.apply_helper_action(en_session, "hint_phrase")
        assert en_session.generate_reply.call_count == 2
        assert "plain English" in en_session.generate_reply.call_args_list[0].kwargs["instructions"]
        assert "everyday English" in en_session.generate_reply.call_args_list[1].kwargs["instructions"]

        hi_tutor = OpenLingoTutorAgent(
            config=SessionConfig(language="hi", level="travel"),
            rpc_bridge=OpenLingoRpcBridge(room),
        )
        hi_session = MagicMock()
        await hi_tutor.apply_helper_action(hi_session, "hint_phrase")
        assert hi_session.generate_reply.call_count == 1
        assert "Devanagari" in hi_session.generate_reply.call_args_list[0].kwargs["instructions"]

    @pytest.mark.asyncio
    async def test_inference_vision_attaches_latest_camera_frame(self) -> None:
        room = _make_room([_make_participant("web-1")])
        cache = CameraFrameCache()
        cache.set_encoded_frame("data:image/jpeg;base64,/9j/4AAQSkZJRg==")

        tutor = OpenLingoTutorAgent(
            config=SessionConfig(),
            rpc_bridge=OpenLingoRpcBridge(room),
            effective_ai_mode="inference",
            camera_cache=cache,
        )
        msg = llm.ChatMessage(role="user", content=["What is this called?"])
        await tutor.on_user_turn_completed(llm.ChatContext(), msg)

        assert len(msg.content) == 2
        assert isinstance(msg.content[1], llm.ImageContent)
        assert msg.content[1].image == "data:image/jpeg;base64,/9j/4AAQSkZJRg=="

        # After frame is cleared, nothing is attached
        cache.clear_frame()
        msg2 = llm.ChatMessage(role="user", content=["Hello"])
        await tutor.on_user_turn_completed(llm.ChatContext(), msg2)
        assert len(msg2.content) == 1


class TestAiModeFallbackAndSessionBuilder:
    def test_gemini_live_falls_back_to_inference_when_key_missing(
        self, caplog: pytest.LogCaptureFixture
    ) -> None:
        with caplog.at_level(logging.WARNING):
            mode, key = resolve_effective_ai_mode("gemini_live", env={})
        assert mode == "inference"
        assert key is None
        assert "Falling back cleanly to 'inference' mode" in caplog.text

    def test_gemini_live_accepts_google_or_gemini_api_key(self) -> None:
        mode1, key1 = resolve_effective_ai_mode(
            "gemini_live", env={"GOOGLE_API_KEY": "g-key-123"}
        )
        assert mode1 == "gemini_live"
        assert key1 == "g-key-123"

        mode2, key2 = resolve_effective_ai_mode(
            "gemini_live", env={"GEMINI_API_KEY": "gem-key-456"}
        )
        assert mode2 == "gemini_live"
        assert key2 == "gem-key-456"

    @pytest.mark.asyncio
    async def test_build_agent_session_for_both_modes_and_voice_genders(
        self, monkeypatch: pytest.MonkeyPatch
    ) -> None:
        monkeypatch.setenv("LIVEKIT_API_KEY", "test_api_key_at_least_32_bytes_long_0001")
        monkeypatch.setenv("LIVEKIT_API_SECRET", "test_api_secret_at_least_32_bytes_0001")
        for code in LANGUAGES:
            monkeypatch.delenv(f"OPENLINGO_TTS_VOICE_{code.upper()}", raising=False)
            monkeypatch.delenv(f"OPENLINGO_TTS_VOICE_{code.upper()}_FEMALE", raising=False)
            monkeypatch.delenv(f"OPENLINGO_TTS_VOICE_{code.upper()}_MALE", raising=False)
        fake_vad: Any = MagicMock()

        for lang_code, profile in LANGUAGES.items():
            for gender in ("female", "male"):
                cfg = SessionConfig(
                    language=lang_code,
                    level="travel",
                    scenario_id="street_tacos",
                    voice_gender=gender,
                )

                s_inf, ro_inf = build_agent_session(
                    config=cfg,
                    effective_ai_mode="inference",
                    gemini_api_key=None,
                    vad=fake_vad,
                )
                assert s_inf is not None
                assert ro_inf.video_input is False
                expected_tts_voice = get_tts_voice(profile, gender, env={})
                tts_obj: Any = s_inf.tts
                assert tts_obj is not None
                # LiveKit Inference TTS stores configured voice in _opts.voice or model/voice
                actual_tts_voice = getattr(
                    getattr(tts_obj, "_opts", None), "voice", getattr(tts_obj, "voice", None)
                )
                assert actual_tts_voice == expected_tts_voice

                s_gem, ro_gem = build_agent_session(
                    config=cfg,
                    effective_ai_mode="gemini_live",
                    gemini_api_key="dummy-google-key",
                    vad=fake_vad,
                )
                assert s_gem is not None
                assert ro_gem.video_input is True
                expected_gemini_voice = get_gemini_voice(profile, gender)
                llm_obj: Any = s_gem.llm
                assert llm_obj is not None
                actual_gemini_voice = getattr(
                    getattr(llm_obj, "_opts", None), "voice", getattr(llm_obj, "voice", None)
                )
                assert actual_gemini_voice == expected_gemini_voice
