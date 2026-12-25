from __future__ import annotations

import os
from dataclasses import dataclass


class ConfigError(RuntimeError):
    pass


def _required(name: str) -> str:
    value = os.environ.get(name, "").strip()
    if not value:
        raise ConfigError(f"the environment variable {name} is required and must not be empty")
    return value


def _optional(name: str, default: str) -> str:
    value = os.environ.get(name, "").strip()
    return value or default


@dataclass(frozen=True, slots=True)
class Settings:
    database_url: str
    product_name: str
    public_url: str
    support_email: str
    debug: bool

    @classmethod
    def from_env(cls) -> Settings:
        return cls(
            database_url=_required("HUB_DATABASE_URL"),
            product_name=_optional("HUB_PRODUCT_NAME", "Tessera"),
            public_url=_optional("HUB_PUBLIC_URL", "http://localhost:4000"),
            support_email=_optional("HUB_SUPPORT_EMAIL", "support@tessera.local"),
            debug=_optional("HUB_DEBUG", "false").lower() == "true",
        )
