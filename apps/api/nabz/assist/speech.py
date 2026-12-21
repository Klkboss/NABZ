import base64
import binascii
import io
import wave

from nabz.assist.catalog import CATALOG
from nabz.assist.providers import ProviderFailure, ProviderHttp
from nabz.assist.schemas import (
    MAX_AUDIO_BYTES,
    Language,
    SpeechRequest,
    SpeechResponse,
    TranscribeRequest,
    TranscriptResponse,
)
from nabz.config import Settings

DEMO_TRANSCRIPTS: dict[Language, str] = {
    "auto": "Mild runny nose for 2 days, no fever",
    "en": "Mild runny nose for 2 days, no fever",
    "hi": "हल्की नाक बह रही है २ दिन से, बुखार नहीं है",
    "hinglish": "Halki naak beh rahi hai do din se, bukhar nahi hai",
}


def decode_audio(encoded: str) -> bytes:
    try:
        data = base64.b64decode(encoded, validate=True)
    except (binascii.Error, ValueError):
        raise ProviderFailure("invalid_audio") from None
    if not data or len(data) > MAX_AUDIO_BYTES:
        raise ProviderFailure("invalid_audio")
    return data


def valid_wav(data: bytes) -> bool:
    try:
        with wave.open(io.BytesIO(data), "rb") as recording:
            frames = recording.getnframes()
            return (
                0 < frames <= 30 * recording.getframerate()
                and len(recording.readframes(frames))
                == frames * recording.getsampwidth() * recording.getnchannels()
            )
    except (wave.Error, EOFError, ValueError, OverflowError):
        return False


def validate_recording(request: TranscribeRequest) -> bytes:
    data = decode_audio(request.audio_base64)
    if not valid_wav(data):
        raise ProviderFailure("invalid_audio")
    # Re-encode only the PCM frames; discard container metadata and trailing chunks.
    with wave.open(io.BytesIO(data), "rb") as recording:
        if (
            recording.getnchannels() not in (1, 2)
            or recording.getsampwidth() != 2
            or not 8000 <= recording.getframerate() <= 48000
        ):
            raise ProviderFailure("invalid_audio")
        frames = recording.readframes(recording.getnframes())
        buffer = io.BytesIO()
        with wave.open(buffer, "wb") as canonical:
            canonical.setnchannels(recording.getnchannels())
            canonical.setsampwidth(recording.getsampwidth())
            canonical.setframerate(recording.getframerate())
            canonical.writeframes(frames)
    return buffer.getvalue()


class SarvamSpeech:
    def __init__(self, settings: Settings, http: ProviderHttp):
        self.settings = settings
        self.http = http

    def headers(self) -> dict[str, str]:
        key = self.settings.sarvam_api_key
        if self.settings.speech_provider != "sarvam" or not key or not key.get_secret_value():
            raise ProviderFailure("not_configured")
        return {"api-subscription-key": key.get_secret_value()}

    def transcribe(self, request: TranscribeRequest) -> TranscriptResponse:
        try:
            if not request.cloud_consent:
                raise ProviderFailure("consent_required")
            data = validate_recording(request)
            fields = {
                "model": "saaras:v4",
                "mode": "codemix" if request.language == "hinglish" else "transcribe",
            }
            if request.language in ("en", "hi"):
                fields["language_code"] = f"{request.language}-IN"
            result = self.http.post(
                "https://api.sarvam.ai/speech-to-text",
                headers=self.headers(),
                data=fields,
                files={"file": ("recording.wav", data, request.mime_type)},
            )
            transcript = result.get("transcript") if isinstance(result, dict) else None
            if not isinstance(transcript, str) or not transcript.strip() or len(transcript) > 500:
                raise ProviderFailure("invalid_output")
            return TranscriptResponse(mode="live", provider="sarvam", transcript=transcript)
        except ProviderFailure as error:
            return TranscriptResponse(mode="unavailable", provider="sarvam", failure=error.reason)

    def synthesize(self, request: SpeechRequest, text: str) -> SpeechResponse:
        if self.settings.speech_provider == "demo":
            return SpeechResponse(mode="device", provider="browser", text=text)
        try:
            if not request.cloud_consent:
                raise ProviderFailure("consent_required")
            result = self.http.post(
                "https://api.sarvam.ai/text-to-speech",
                headers=self.headers(),
                limit=3_000_000,
                json={
                    "text": text,
                    "language_code": f"{request.language}-IN",
                    "model": "bulbul:v3",
                    "speaker": "shubh",
                    "output_audio_codec": "wav",
                },
            )
            audios = result.get("audios") if isinstance(result, dict) else None
            if not isinstance(audios, list) or len(audios) != 1 or not isinstance(audios[0], str):
                raise ProviderFailure("invalid_output")
            try:
                data = decode_audio(audios[0])
            except ProviderFailure:
                raise ProviderFailure("invalid_output") from None
            if not valid_wav(data):
                raise ProviderFailure("invalid_output")
            return SpeechResponse(mode="live", provider="sarvam", text=text, audio_base64=audios[0])
        except ProviderFailure as error:
            return SpeechResponse(
                mode="device", provider="browser", text=text, failure=error.reason
            )


def speech_template(request: SpeechRequest) -> str | None:
    return CATALOG.templates.get(request.template_id, {}).get(request.language)
