from __future__ import annotations

from datetime import datetime

import msgspec


class LatestRelease(msgspec.Struct):
    tag_name: str
    version: str
    notes: str
    published_at: datetime
    release_url: str


class TelemetryPayload(msgspec.Struct, omit_defaults=True):
    instanceId: str  # noqa: N815 - the sender names the field
    version: str = ""
    userCount: int | None = None  # noqa: N815
    pageCount: int | None = None  # noqa: N815
    spaceCount: int | None = None  # noqa: N815
    workspaceCount: int | None = None  # noqa: N815


class TelemetryAccepted(msgspec.Struct):
    accepted: bool
    event_id: int
