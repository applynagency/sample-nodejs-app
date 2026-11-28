# Applyn sample app

A small notes app in three parts, to try [Applyn Cloud](https://github.com/applyn-clinic-saas/applyn-cloud) with a real stack:

| Folder | What | Port | Needs |
|---|---|---|---|
| `web/` | Page + a small Node server that passes `/api/*` to the API | 3000 | `API_URL` |
| `api/` | Notes API (Node, `pg`) | 4000 | `DATABASE_URL` |
| `db/`  | Postgres 17 | 5432 | `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` |

The browser only talks to `web`. `web` reaches `api`, and `api` reaches `db`, over the team's private network, so only `web` needs a public address.

## Deploy on Applyn Cloud

**One click:** Projects → New project → *Start from the sample app*. This creates the three apps in a new project, sets their variables and deploys them.

**By hand:** in a project, add three apps from this repo with *Base directory* `db`, `api` and `web`, then set:

```
sample-db   POSTGRES_USER=app
            POSTGRES_PASSWORD=<something long>
            POSTGRES_DB=app
            DATABASE_URL=postgres://${{sample-db.POSTGRES_USER}}:${{sample-db.POSTGRES_PASSWORD}}@${{sample-db.PRIVATE_HOST}}:5432/${{sample-db.POSTGRES_DB}}
sample-api  DATABASE_URL=${{sample-db.DATABASE_URL}}
sample-web  API_URL=${{sample-api.PRIVATE_URL}}
```

Or draw a line from one box to another on the canvas and pick what it needs.

The API waits for the database by itself, so the order of deploys does not matter.

## Run locally

```
docker compose up --build
```

Open http://localhost:3000.

## Good to know

- The database keeps its data inside the container. A redeploy of `sample-db` starts it empty. Use a managed database for real data.
- `GET /health` on `web` and `api` returns 200 when they are ready.
