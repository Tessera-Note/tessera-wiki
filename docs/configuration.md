# Configuration

Settings live in `.env` next to `docker-compose.yaml`. After a change run
`docker compose up -d`: it recreates only the containers the change concerns.

## Required

| Variable | What it is |
|---|---|
| `APP_SECRET` | signs the sign-in cookies and encrypts the stored secrets, at least 32 characters. Never change it later |
| `POSTGRES_PASSWORD` | the password of both databases, applied when they are created |
| `RUSTFS_SECRET_KEY` | the key of the attachment storage, at least 8 characters |
| `COLLAB_INTERNAL_TOKEN` | the secret between the server and live editing, letters and digits only |

`./start.sh` generates them. Keep a copy of `.env` in a safe place: without
`APP_SECRET` the stored AI keys and the secrets of the sign-in providers cannot be
read again.

## Address

| Variable | Default | What it is |
|---|---|---|
| `LOCAL_PORT` | `8080` | the port on this machine |
| `BIND_ADDRESS` | `0.0.0.0` | the address it listens on, `127.0.0.1` behind your own proxy |
| `APP_URL` | `http://localhost:LOCAL_PORT` | the address people open. It goes into letters and links, and an `https` address makes the sign-in cookie secure |
| `TRUST_PROXY_HOPS` | `1` | how many proxies stand in front of the server, `2` with your own one |

## Mail

| Variable | Default | What it is |
|---|---|---|
| `MAIL_DRIVER` | `log` | `smtp` sends letters, `log` writes them into the server log |
| `MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME` | `wiki@example.com`, `Tessera` | the sender, put your own address here |
| `SMTP_HOST`, `SMTP_PORT` | empty, `587` | the mail server |
| `SMTP_USERNAME`, `SMTP_PASSWORD` | empty | its account |
| `SMTP_SECURE` | `false` | `true` for TLS from the start, usually port 465 |
| `HUB_SUPPORT_EMAIL` | `MAIL_FROM_ADDRESS` | the contact on the support page |

## Files

| Variable | Default | What it is |
|---|---|---|
| `FILE_UPLOAD_SIZE_LIMIT` | `50mb` | the largest attachment |
| `FILE_IMPORT_SIZE_LIMIT` | `200mb` | the largest archive for an import |
| `PDF_EXPORT_TIMEOUT` | `120` | seconds one PDF export may take |

The proxy accepts requests up to 220 MB. For a larger limit change
`client_max_body_size` in `config/nginx.conf` as well.

## The AI assistant

It is off until a model provider is set. The usual place is the wiki itself,
Settings > AI: the key is stored encrypted and can be replaced without a restart.
The same settings in `.env` serve as defaults.

| Variable | What it is |
|---|---|
| `AI_DRIVER` | `openai`, `openrouter`, `openai-compatible`, `gemini` or `ollama` |
| `AI_BASE_URL` | the address of an OpenAI-compatible service |
| `OPENAI_API_KEY` | the key for `openai`, `openrouter` and `openai-compatible` |
| `GEMINI_API_KEY` | the key for `gemini` |
| `OLLAMA_API_URL` | the address of Ollama, for a model on your own hardware |
| `AI_CHAT_MODEL`, `AI_COMPLETION_MODEL`, `AI_EMBEDDING_MODEL` | names of the models |

## Sign-in

SAML, OIDC and LDAP are set up in the wiki, Settings > Single sign-on. Google takes
two values from `.env`, `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, and the
callback address `https://<your address>/api/sso/google/callback`.

## Telemetry

Daily counters go to the `tessera-hub` container of the same project and not
outside. `DISABLE_TELEMETRY=true` turns them off.
