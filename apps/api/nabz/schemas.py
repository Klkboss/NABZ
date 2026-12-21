from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field


class HealthBase(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid", frozen=True)

    service: Literal["nabz-api"] = "nabz-api"
    mode: Literal["demo"] = "demo"
    version: str


class Healthy(HealthBase):
    status: Literal["ok"] = "ok"
    database: Literal["ready"] = "ready"


class Degraded(HealthBase):
    status: Literal["degraded"] = "degraded"
    database: Literal["unavailable"] = "unavailable"


HealthResponse = Annotated[Healthy | Degraded, Field(discriminator="status")]
