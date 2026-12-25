# Backup and restore

## Backing up

```sh
scripts/backup.sh
```

The wiki keeps working meanwhile. The result is a directory `backups/<time>/`:

| File | What is in it |
|---|---|
| `tessera.sql.gz` | pages, spaces, people, permissions, history |
| `tessera_hub.sql.gz` | versions and telemetry of the instance |
| `attachments/` | the attached files |

Another place is given as an argument: `scripts/backup.sh /mnt/backup`. A backup on
the same disk does not survive the disk, so copy it elsewhere.

Two things are not inside, keep them next to it:

- `.env`. Without its `APP_SECRET` the stored AI keys and the secrets of the sign-in
  providers cannot be read
- the license file

For a backup every night, add a line to `crontab -e`:

```
30 2 * * * /path/to/tessera-wiki/scripts/backup.sh /mnt/backup
```

The script does not delete old backups.

## Restoring

```sh
scripts/restore.sh backups/20260918T101500Z --yes
```

It replaces the databases with the backup, puts the attached files back and starts the
wiki. What was written after the backup is lost. Files uploaded after it stay in the
storage, and the restored database does not refer to them.

Restore into the version the backup was made with, and update afterwards.

## Moving to another machine

1. Make a backup and stop the old wiki with `docker compose down`.
2. On the new machine clone the repository, check out the same release and copy `.env`
   and the backup there.
3. Run `./start.sh`, then `scripts/restore.sh <backup> --yes`.
4. Upload the license file on Settings > License. A license is bound to one
   installation. If it is refused as belonging to another one, ask in
   [Issues](https://github.com/Tessera-Note/tessera-wiki/issues) to move it, and do not
   attach the file.
