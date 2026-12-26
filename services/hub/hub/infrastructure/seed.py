from __future__ import annotations

import logging
import os
import re

from sqlalchemy.ext.asyncio import AsyncSession

from hub.infrastructure.repositories import DocPageRepo, ReleaseRepo

logger = logging.getLogger(__name__)

DOC_PAGES: list[dict[str, object]] = [
    {
        "slug": "api",
        "section": "guide",
        "position": 10,
        "title": "API keys",
        "body": """
# API keys

An API key gives a program access to the workspace on behalf of the person who
created the key. A key has no permissions of its own: it can reach exactly what
its owner can.

## Creating a key

1. Open the account settings, the API keys section
2. Enter a name, and an expiry date if the key is needed for a short time
3. Create the key and save the value right away: it is shown only once

## Using a key

Send the key in a header.

```
Authorization: Bearer <key>
```

Requests go to the address of the wiki, with the `/api` prefix.

```
curl -X POST https://<address>/api/pages/info \\
  -H 'Authorization: Bearer <key>' \\
  -H 'Content-Type: application/json' \\
  -d '{"pageId": "<identifier>"}'
```

## Revoking a key

A key is revoked in the same section of the settings and stops working at once,
without a restart. The keys of a deactivated person do not work, even
if the keys themselves are active.
""".strip(),
    },
    {
        "slug": "mcp",
        "section": "guide",
        "position": 20,
        "title": "Connecting over MCP",
        "body": """
# Connecting over MCP

MCP gives an AI client access to the content of the workspace: searching,
reading and editing pages, working with comments, labels, templates and bases.

## What you need

1. The MCP switch, turned on by an administrator in the AI settings
2. An API key, created in the account settings

## Address

```
https://<address>/api/mcp
```

Calls are `POST` requests with the API key in the `Authorization` header.

## Example of a client configuration

```json
{
  "mcpServers": {
    "tessera": {
      "url": "https://<address>/api/mcp",
      "headers": { "Authorization": "Bearer <key>" }
    }
  }
}
```

## Limits of access

The tools work within the permissions of the owner of the key. A page from
another workspace is reported as not found. Requests are rate limited per person.
""".strip(),
    },
    {
        "slug": "license",
        "section": "meta",
        "position": 0,
        "title": "License",
        "body": """
# License

The server runs with a license file. The workspace owner installs it on
Settings > License; the same page shows the term, the seats and the state.

Without a valid license the server answers only sign-in and the license page.
After the license expires the wiki keeps working for the grace days written in
the file and shows a notice. While there are more active members than seats, the
wiki is read-only except for managing members. The data stays in your database
in every case.

The screens, collaborative editing, this service and the database schema are open
source under AGPL-3.0. The server is a separate program under its own license.
""".strip(),
    },
    {
        "slug": "support",
        "section": "meta",
        "position": 0,
        "title": "Support",
        "body": """
# Support

This instance is run by your organization.

- send questions about access and everyday work to the workspace administrator
- describe a failure with the address of the page, the time and what you expected
  to see instead
- look at the release list before writing: the behavior may have changed in a new
  version

The contact address below is set in the configuration of this instance.
""".strip(),
    },
]


def version_order(version: str) -> tuple[int, ...]:
    return tuple(int(part) for part in re.findall(r"\d+", version))


async def seed_initial_content(session: AsyncSession) -> None:
    doc_repo = DocPageRepo(session)
    for page in DOC_PAGES:
        await doc_repo.upsert(
            slug=str(page["slug"]),
            section=str(page["section"]),
            title=str(page["title"]),
            body=str(page["body"]),
            position=int(page["position"]),  # type: ignore[arg-type]
        )

    version = os.environ.get("HUB_SEED_RELEASE_VERSION", "").strip()
    if not version:
        return

    order = version_order(version)
    if not order:
        logger.warning("HUB_SEED_RELEASE_VERSION names no numbered release: %s", version)
        return

    release_repo = ReleaseRepo(session)
    if await release_repo.get_by_version(version) is not None:
        return
    latest = await release_repo.latest()
    await release_repo.add(
        version=version,
        notes="First registration of the instance version.",
        is_latest=latest is None or order > version_order(latest.version),
    )
