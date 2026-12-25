# Building from the sources

The screens, live editing, the version service and the blocks of the editor are
built from this repository. The server is not: it comes as the image
`ghcr.io/tessera-note/tessera-server`.

```sh
docker compose -f docker-compose.yaml -f docker-compose.build.yaml up -d --build
```

The command needs the same `.env` as a usual start: `./start.sh` makes it, or copy
`.env.example` and fill in the required values.

The images get the names from `docker-compose.yaml`, so a later
`docker compose up -d` runs what you built. `docker compose pull` brings the
published images back.

If you change the sources and let other people use your version over a network, the
AGPL-3.0 asks you to offer them your sources.

## Checking a change

You need Node 22 and pnpm 10.

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm --filter @tessera/web check
pnpm --filter @tessera/web lint
```

`build` compiles the blocks of the editor and then the screens, `check` verifies the
types, `lint` the formatting.

## The database schema

`schema/schema.hcl` declares the tables, and Atlas brings the database to it on
every start. `baseline.sql` runs before it and creates the functions and
extensions, `after-atlas.sql` runs after it and creates the triggers and the
indexes Atlas cannot describe. There are no migration files.
