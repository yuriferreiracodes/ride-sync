# RideSync

Real-time ride-hailing simulator for desktop browsers. It shows two iPhones side by side: passenger and driver.

**Status:** MVP is ready. Run it with Docker Compose. See `README.md`.

## Stack

- **Frontend:** React, TypeScript, Tailwind CSS, shadcn/ui
- **Backend:** Python, FastAPI, Pydantic
- **Maps and routes:** MapLibre GL JS, OpenStreetMap, OSRM
- **Data:** PostgreSQL, PostGIS, Redis
- **Real time:** WebSocket
- **Autopilot:** Ollama with a local model
- **Local environment:** Docker Compose

## Product rules

- Keep both apps synchronized in real time.
- Use the same iPhone model, size, and frame for both apps.

## Design

- Take inspiration from Uber's clean design and color palette, but create an original interface.
- Use black, white, gray, and subtle accent colors.
- Follow Apple design principles.
- Use realistic iPhone frames.
- Make the map the main part of both apps.
- Keep the desktop layout clean, modern, and minimal.

## Engineering

- Follow clean code and good software engineering practices.
- Keep the architecture simple.
- Follow YAGNI, KISS, and DRY.

## Writing

- Use simple English (A2).
- Keep the documentation short and clear.
- Update `README.md` when the setup or stack changes.
