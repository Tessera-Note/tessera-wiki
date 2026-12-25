# API and MCP

## Keys

A personal key is created in the account settings, API keys, and shown in full only
once. It travels in a header and has the permissions of the person who created it:

```sh
curl -X POST https://wiki.example.com/api/pages/info \
  -H 'Authorization: Bearer <key>' \
  -H 'Content-Type: application/json' \
  -d '{"pageId": "<identifier>"}'
```

## Format

Actions are `POST` requests with a JSON body. Uploading and serving files use their
natural form.

A failure arrives as `{code, message, params}`. `code` is a stable name such as
`error.auth.session_expired`, `message` is an English text for a developer.

Lists come in pages. Pass `nextCursor` of the answer back as it is; an empty
`nextCursor` means the end. A page may be shorter than asked, because entries the
person may not see are left out.

## What is available

| Area | Path |
|---|---|
| Spaces, pages, tree, trash, history | `/api/spaces`, `/api/pages` |
| Comments, labels, favorites | `/api/comments`, `/api/labels`, `/api/favorites` |
| Attachments and files | `/api/attachments`, `/api/files` |
| Search and public links | `/api/search`, `/api/share` |
| Workspace, members, groups, invitations | `/api/workspace`, `/api/groups` |
| Templates and bases | `/api/templates`, `/api/bases` |
| Import and export | `/api/file-tasks`, `/api/pages/export`, `/api/spaces/export`, `/api/docx-export`, `/api/pdf-export` |
| Assistant | `/api/ai` |

Sign-in, two-factor codes, the assistant, MCP, exports and the license check have
limits on the number of requests.

Without a valid license every address except sign-in, `/api/health` and
`/api/license/*` answers 403 with `error.license.invalid`.

## MCP

MCP lets an AI client search, read and edit pages within the permissions of the
owner of the key. An administrator turns it on in Settings > AI. The address is
`/api/mcp`, the same keys work there:

```json
{
  "mcpServers": {
    "tessera": {
      "url": "https://wiki.example.com/api/mcp",
      "headers": { "Authorization": "Bearer <key>" }
    }
  }
}
```
