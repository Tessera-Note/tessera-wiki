# Installation

## What you need

- a Linux machine, x86-64. There are no images for ARM
- Docker with the Compose plugin, version 2.20 or newer: `docker compose version`
- `git`, and `openssl` and `curl` for the start script
- 10 GB of free disk space: the images take about 6 GB, the rest is for your data.
  At rest the services use about 1 GB of memory, a PDF export needs more
- outgoing HTTPS to `ghcr.io` and Docker Hub for the images and to
  `license.tesseradocs.com` for the license check

Port 8080 must be free, or set another one in `LOCAL_PORT`.

## The short way

```sh
git clone https://github.com/Tessera-Note/tessera-wiki.git
cd tessera-wiki
./start.sh
```

The first start downloads the images and takes a few minutes.

## By hand

1. Copy `.env.example` to `.env` and fill in the four required values. The file says
   how to generate each of them.
2. Start the services:

   ```sh
   docker compose up -d
   ```

3. Wait until the wiki answers:

   ```sh
   curl -f http://localhost:8080/api/health
   ```

Four containers finish their work and stop, `docker compose ps -a` shows them as
`Exited (0)`: `tessera-schema-base`, `tessera-schema-tables` and
`tessera-schema-rest` prepare the database, `tessera-storage-init` prepares the file
storage. That is how it should be.

## The first account

Open `http://localhost:8080`. An empty wiki shows a setup screen that creates the
workspace and its owner. It works once, other people join by invitation.

Until mail is set up, invitations are not sent. Copy the invitation link on
Settings > Members and pass it on, or set up [mail](configuration.md#mail).

## The license

1. Fill in the form on [tesseradocs.com](https://tesseradocs.com/#trial) and download
   the license file. The first year is free.
2. Upload it on Settings > License. Only the owner of the workspace can do that.

Without a valid license the wiki answers only sign-in and the license page. The first
check binds the license to your installation. When it ends, the wiki works for 14
more days and shows a notice. A continuation keeps the number of the license, nothing
has to be reinstalled.

The server checks the license once a day. If it cannot reach `license.tesseradocs.com`,
the wiki shows a notice and works for at least 14 more days.

## Updating

```sh
scripts/backup.sh
git pull
docker compose up -d
```

`docker-compose.yaml` names the version of the images, so a new version arrives with
`git pull`. Changes of the database schema are applied during the start. If
`TESSERA_VERSION` is set in `.env`, it wins over the file: remove it or change it.

To go back, check out the previous release with `git checkout <tag>`, start it and
restore the backup made before the update, see [Backup and restore](backup.md).

## When something does not work

```sh
docker compose ps -a
docker compose logs --tail 100 tessera-server
```

| What you see | What to check |
|---|---|
| `set APP_SECRET in .env` and similar | `.env` is missing, or the value in it is empty |
| `port is already allocated` | another program uses the port, change `LOCAL_PORT` |
| `another copy of the server already works with this database` | two servers run on one database, stop the second one |
| After signing in the wiki asks to sign in again | `APP_URL` starts with `https`, and the address in the browser with `http` |
| Live editing does not connect behind your proxy | the proxy does not pass WebSocket connections, see [Domain and HTTPS](https.md) |

## Removing

`docker compose down` removes the containers and keeps the data. With the `-v` option
it also deletes the volumes: the databases, the attached files and the installed
license. Without a backup there is no way back from that.
