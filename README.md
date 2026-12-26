<p align="center">
  <img src="docs/images/logo.svg" width="72" alt="">
</p>

<h1 align="center">Tessera</h1>

<p align="center">
  <b>Your team's wiki on your own hardware.</b><br>
  A self-hosted alternative to Notion with real-time editing, per-page permissions and single sign-on.
</p>

<p align="center">
  <a href="https://tesseradocs.com">Website</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="docs/installation.md">Documentation</a> ·
  <a href="https://tesseradocs.com/#trial">Get a free license</a>
</p>

![A Tessera page with a table, a task list, code, a callout and a diagram](docs/images/editor.webp)

Tessera keeps the knowledge of a team in one place: a workspace holds spaces, a
space holds a tree of pages. It runs as one Docker Compose project on a machine you
control, together with its database, file storage, search, diagram editor and PDF
export. Your content stays in your database.

## Features

| | |
|---|---|
| **Writing** | Real-time editing with a named cursor for everyone, tables, task lists, code, callouts, formulas, Mermaid, Draw.io and Excalidraw |
| **Organizing** | Spaces with a tree of pages, labels, favorites, templates, page history, trash, comments, notifications |
| **Bases** | Tables over pages with typed properties, formulas, filters and saved views |
| **Access** | Roles in the workspace and in a space, groups, permissions on a single page, public links you control, audit log |
| **Sign-in** | Password and two-factor sign-in, SAML, OIDC, LDAP, Google, provisioning over SCIM |
| **Finding** | Full-text search, and an optional AI assistant that answers from the pages the person may read |
| **Moving in and out** | Import of Markdown, HTML, DOCX, Notion and Confluence archives, export to Markdown, HTML, DOCX and PDF |
| **Automation** | HTTP API with personal keys, MCP server for AI clients |
| **Languages** | Thirteen languages for the interface and email, with a right-to-left layout for Arabic |

<table>
  <tr>
    <td width="50%"><img src="docs/images/coediting.webp" alt="Two people edit the same page"></td>
    <td width="50%"><img src="docs/images/bases.webp" alt="A base with a computed column"></td>
  </tr>
  <tr>
    <td align="center">Editing together, live</td>
    <td align="center">A base with a computed column and a saved view</td>
  </tr>
</table>

Six short videos show it at work on [tesseradocs.com](https://tesseradocs.com).

## Quick start

You need a Linux machine (x86-64) with Docker, the Compose plugin 2.20 or newer,
`git`, `openssl` and `curl`, and 10 GB of free disk space.

```sh
git clone https://github.com/Tessera-Note/tessera-wiki.git
cd tessera-wiki
./start.sh
```

The script generates the secrets into `.env`, downloads the images, starts the
services and waits until the wiki answers. Then

1. open `http://localhost:8080` and create the workspace and its owner
2. get a free license for the first year on
   [tesseradocs.com](https://tesseradocs.com/#trial) and upload the file on
   Settings > License
3. invite the team on Settings > Members

To open the wiki to the team under its own domain, put a proxy with TLS in front of
it: [Domain and HTTPS](docs/https.md).

## Everyday commands

| What for | Command |
|---|---|
| Start, or apply a change in `.env` | `docker compose up -d` |
| Stop, the data stays | `docker compose down` |
| Read the server log | `docker compose logs -f tessera-server` |
| Back up | `scripts/backup.sh` |
| Update | `scripts/backup.sh && git pull && docker compose up -d` |

## Documentation

| | |
|---|---|
| [Installation](docs/installation.md) | requirements, installing by hand, the license, updating, troubleshooting |
| [Configuration](docs/configuration.md) | the settings in `.env`: address, mail, files, the assistant |
| [Domain and HTTPS](docs/https.md) | nginx and Caddy in front of the wiki |
| [Backup and restore](docs/backup.md) | what is saved, how to bring it back |
| [API and MCP](docs/api.md) | keys, format, addresses |
| [SCIM failure codes](docs/scim-errors.md) | for the administrator of the identity provider |
| [Building from the sources](docs/building.md) | the open part of Tessera |

## How it is built

```mermaid
flowchart LR
  browser([Browser]) --> proxy[tessera-proxy]
  proxy --> web[tessera-web<br>screens]
  proxy --> server[tessera-server<br>rules, permissions, API]
  proxy --> collab[tessera-collab<br>live editing]
  web --> server
  collab --> server
  server --> db[(PostgreSQL)]
  server --> redis[(Redis)]
  server --> storage[(File storage, S3)]
  server --> helpers[PDF export, web search,<br>version service]
```

Only the proxy is published. The rules and the permissions live in the server, the
screens and live editing ask it.

| Directory | What is in it | Stack |
|---|---|---|
| `apps/web` | the screens | SvelteKit 2, Svelte 5, Tailwind 4 |
| `services/collab` | live editing and document conversion | Node 22, Hocuspocus, Yjs |
| `packages/editor-ext-svelte` | the blocks of the editor | TypeScript, Tiptap 3 |
| `services/hub` | versions, help pages, telemetry of the instance | Python 3.13, Litestar |
| `schema` | the database schema | PostgreSQL 18, Atlas |
| `config` | settings of the proxy and of the web search | nginx, SearXNG |

## What leaves your machine

- **The license check.** Once a day the server contacts the license server and sends
  the license, an identifier of the installation, a random key that binds the license
  to it, the number of members and the version. Page content is not sent.
- **Email**, once you set an SMTP server. Until then letters go to the server log.
- **The AI assistant**, once you set a model provider. It is off by default and can
  work with a model on your own hardware. When it searches the web, the query goes
  to public search engines through the `tessera-searxng` container.

## Price and license

The first year is free, without a card and without a member limit. After that it is
$30 a year for the whole team, with the same features. When a license ends, the wiki
works for 14 more days and then waits for a new one. The data stays in your
database.

The sources in this repository are open under [AGPL-3.0](LICENSE). The server,
`ghcr.io/tessera-note/tessera-server`, is a separate program: it comes as a ready
image under a proprietary license. Third-party components are listed in
[NOTICE](NOTICE).

## Help

Questions and bug reports are welcome in
[Issues](https://github.com/Tessera-Note/tessera-wiki/issues). Name the version, what
you did and what you expected to see. Please report a vulnerability privately:
**Security > Report a vulnerability**.
