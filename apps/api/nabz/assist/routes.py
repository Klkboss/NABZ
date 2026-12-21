import httpx
from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import ValidationError
from starlette.concurrency import run_in_threadpool

from nabz.assist.extraction import extract_assistance
from nabz.assist.providers import ProviderHttp
from nabz.assist.schemas import (
    MAX_AUDIO_BASE64,
    AssistStatus,
    DemoTranscriptRequest,
    ExtractionResponse,
    ExtractRequest,
    SpeechRequest,
    SpeechResponse,
    TranscribeRequest,
    TranscriptResponse,
)
from nabz.assist.speech import DEMO_TRANSCRIPTS, SarvamSpeech, speech_template
from nabz.config import Settings


def create_assist_router(
    settings: Settings, transport: httpx.BaseTransport | None = None
) -> APIRouter:
    router = APIRouter(prefix="/api/v1/ai", tags=["fictional assistance"])
    http = ProviderHttp(settings, transport)
    speech = SarvamSpeech(settings, http)

    @router.get("/status", response_model=AssistStatus)
    def status(response: Response) -> AssistStatus:
        response.headers["Cache-Control"] = "no-store"
        return AssistStatus(
            ai_provider=settings.ai_provider,
            ai_configured=settings.ai_provider != "gemini"
            or bool(settings.gemini_api_key and settings.gemini_api_key.get_secret_value()),
            speech_provider=settings.speech_provider,
            speech_configured=settings.speech_provider == "sarvam"
            and bool(settings.sarvam_api_key and settings.sarvam_api_key.get_secret_value()),
        )

    @router.post("/extract", response_model=ExtractionResponse)
    def extract(request: ExtractRequest, response: Response) -> ExtractionResponse:
        response.headers["Cache-Control"] = "no-store"
        return extract_assistance(request, settings, http)

    @router.post("/transcribe/demo", response_model=TranscriptResponse)
    def demo(request: DemoTranscriptRequest, response: Response) -> TranscriptResponse:
        response.headers["Cache-Control"] = "no-store"
        return TranscriptResponse(
            mode="simulated", provider="demo", transcript=DEMO_TRANSCRIPTS[request.language]
        )

    @router.post(
        "/transcribe",
        response_model=TranscriptResponse,
        openapi_extra={
            "requestBody": {
                "required": True,
                "content": {"application/json": {"schema": TranscribeRequest.model_json_schema()}},
            }
        },
    )
    async def transcribe(request: Request, response: Response) -> TranscriptResponse:
        # Stream the request with a hard ceiling before parsing untrusted audio JSON.
        response.headers["Cache-Control"] = "no-store"
        body = bytearray()
        async for chunk in request.stream():
            if len(body) + len(chunk) > MAX_AUDIO_BASE64 + 2048:
                raise HTTPException(
                    413, "Recording exceeds size limit", headers={"Cache-Control": "no-store"}
                )
            body.extend(chunk)
        try:
            payload = TranscribeRequest.model_validate_json(body)
        except ValidationError:
            raise HTTPException(
                422, "Invalid fictional audio request", headers={"Cache-Control": "no-store"}
            ) from None
        return await run_in_threadpool(speech.transcribe, payload)

    @router.post("/speech", response_model=SpeechResponse)
    def synthesize(request: SpeechRequest, response: Response) -> SpeechResponse:
        response.headers["Cache-Control"] = "no-store"
        text = speech_template(request)
        if text is None:
            raise HTTPException(
                422, "Unknown approved speech template", headers={"Cache-Control": "no-store"}
            )
        return speech.synthesize(request, text)

    return router
