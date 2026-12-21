from fastapi import APIRouter, Response

from nabz.research.provider import DifferentialResearchProvider
from nabz.research.report import ResearchEnvelope, load_report
from nabz.research.schemas import ResearchPrediction, SampleRequest


def create_research_router(provider: DifferentialResearchProvider) -> APIRouter:
    router = APIRouter(prefix="/api/v1/research", tags=["fictional judge research"])

    @router.get("/report", response_model=ResearchEnvelope)
    def report(response: Response) -> ResearchEnvelope:
        response.headers["Cache-Control"] = "no-store"
        return ResearchEnvelope(report=load_report(), status=provider.status())

    @router.post("/sample", response_model=ResearchPrediction)
    def sample(request: SampleRequest, response: Response) -> ResearchPrediction:
        response.headers["Cache-Control"] = "no-store"
        return provider.predict_sample(request.sample_id)

    return router
