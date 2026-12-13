"""Local security policy. No implicit dotenv loading or default credentials."""
from typing import Literal
from urllib.parse import urlsplit

from pydantic import BaseModel, ConfigDict, Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Principal(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True, hide_input_in_errors=True)
    digest: str = Field(pattern=r"^[0-9a-f]{64}$", repr=False)
    role: Literal["learner", "operator"]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="KMT_", frozen=True, hide_input_in_errors=True)
    principals: tuple[Principal, ...] = Field(default=(), max_length=128, repr=False)
    allowed_origins: tuple[str, ...] = ("http://localhost:5173", "http://127.0.0.1:5173")
    concurrency: int = Field(2, ge=1, le=4)
    requests_per_minute: int = Field(90, ge=1, le=600)
    timeout_seconds: float = Field(3, gt=0, le=15)
    startup_seconds: float = Field(10, gt=0, le=20)
    cpu_seconds: int = Field(8, ge=1, le=20)
    memory_mib: int = Field(384, ge=32, le=1024)

    @field_validator("principals")
    @classmethod
    def unique(cls, values):
        if len({v.digest for v in values}) != len(values):
            raise ValueError("Duplicate access identity")
        return values

    @field_validator("allowed_origins")
    @classmethod
    def exact_origins(cls, values):
        for value in values:
            url = urlsplit(value)
            if (not url.hostname or url.username is not None or url.path or url.query or
                    url.fragment or "*" in value or "\\" in value or not value.isascii()
                    or any(c.isspace() for c in value) or url.geturl() != value
                    or url.port == 0 or (url.scheme != "https" and not (
                        url.scheme == "http" and url.hostname in {"localhost", "127.0.0.1", "::1"}))):
                raise ValueError("Expected exact HTTPS origin or HTTP loopback origin")
        return values
