# Domain and HTTPS

The wiki listens on plain HTTP. To open it to other machines put a proxy with TLS
in front of it. Three settings in `.env` belong together:

```sh
APP_URL=https://wiki.example.com
BIND_ADDRESS=127.0.0.1
TRUST_PROXY_HOPS=2
```

- `APP_URL` is the address people open. It decides what links in letters look like
  and whether the sign-in cookie is secure
- `BIND_ADDRESS=127.0.0.1` closes the plain port to the network, only the proxy on
  the same machine reaches it
- `TRUST_PROXY_HOPS=2` counts your proxy and the one of the wiki. Limits on sign-in
  attempts and the audit log rely on the client address, and a wrong number makes
  that address wrong

Apply them with `docker compose up -d`.

## Caddy

Caddy gets the certificate itself and passes WebSocket connections without extra
settings.

```
wiki.example.com {
    reverse_proxy 127.0.0.1:8080
}
```

## nginx

```nginx
server {
    listen 443 ssl;
    server_name wiki.example.com;

    ssl_certificate     /etc/letsencrypt/live/wiki.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/wiki.example.com/privkey.pem;

    client_max_body_size 220m;

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto https;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 3600s;
        proxy_send_timeout 3600s;
    }
}

server {
    listen 80;
    server_name wiki.example.com;
    return 301 https://$host$request_uri;
}
```

Live editing and notifications need the `Upgrade` and `Connection` headers.

## The proxy on another machine

Set `BIND_ADDRESS` to the address in the internal network and let only the proxy
reach the port, with a firewall. Whoever reaches the port directly can name any
client address in a header.
