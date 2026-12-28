# RideSync

RideSync is a real-time ride-hailing simulator. It runs in a desktop browser and shows two iPhones side by side: one for the passenger and one for the driver. The city is Miami.

When something changes in one app, the other app updates in real time.

> **Status:** MVP.

## Stack

| Area | Tools |
| --- | --- |
| Frontend | React, TypeScript, Tailwind CSS, shadcn/ui |
| Backend | Python, FastAPI, Pydantic |
| Maps and routes | MapLibre GL JS, OpenStreetMap, OSRM |
| Data | PostgreSQL, PostGIS, Redis |
| Real time | WebSocket |
| Autopilot | Ollama with a local model (`qwen3:4b-instruct`) |
| Local environment | Docker Compose |

## Design

- Clean and minimal desktop layout
- Two realistic iPhones with the same model, size, and frame
- Maps as the main part of both apps
- Black, white, and gray, with subtle accent colors

## Getting started

You only need Docker and an internet connection.

```bash
docker compose up -d --build
```

The first start downloads the autopilot model (about 2.5 GB).

With an NVIDIA GPU, run this once before you start. It makes the autopilot much faster:

```bash
cp .env.example .env
```

Open <http://localhost:5280>.

1. **Passenger:** choose a destination and request a ride.
2. **Driver:** accept the ride. The car drives to the pickup by itself.
3. **Driver:** start the trip, then complete it at the destination.
4. **Passenger:** rate the trip.

Turn on **Autopilot** in the driver app to let the AI play the driver. It accepts or declines rides, starts and completes trips, and answers the chat. The first time, the AI needs about a minute to load.

The **Activity** button opens a timeline of what the passenger, the driver, and the AI do. Open an event to see its technical details, such as the options that the AI had.

Run the backend tests:

```bash
docker compose run --rm --build --no-deps backend-tests
```

Stop the app. Add `-v` to also delete the database:

```bash
docker compose down
```

## Settings

Set these variables in a `.env` file.

| Variable | Default | Use |
| --- | --- | --- |
| `APP_PORT` | `5280` | Port of the web app |
| `SIMULATION_SPEED` | `10` | How many times faster than real life the car drives |
| `OLLAMA_MODEL` | `qwen3:4b-instruct` | Model for the autopilot |
| `OSRM_URL` | `https://router.project-osrm.org` | Route server. The default is a public demo, so use your own for heavy use |

## How it works

```text
Passenger app ──┐                      ┌── Redis: live state and events
                ├── WebSocket ── FastAPI ── PostgreSQL + PostGIS: places and rides
Driver app ─────┘                      ├── OSRM: routes
                                       └── Ollama: autopilot
```

- Each phone has its own WebSocket and only sends commands, such as `accept_ride`.
- The server checks the ride rules, saves the new state, and sends it to both phones.
- The server moves the car, so both maps always show the same position.
- The autopilot model only picks from the actions allowed at that moment. If it fails, simple rules continue the ride.
- The ride rules are in `backend/app/domain.py`.
- Run only one backend process. It owns the car simulation.
