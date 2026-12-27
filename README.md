# Twiggy Genie
## Setup
`npm install`, copy `.env.example` to `.env`, then `npm run seed`, `npm test`, `npm run dev`.

## Test token
`POST /api/eval/token` with `{"diet":"veg","allergens":[],"city":"Chennai","budget":500}`. Use the token as the bearer token for `/mcp`.

## Assumptions
ETA uses straight-line travel at 20 km/h. Restaurant hours are checked in IST. Order status advances over 15 minutes (demo simulator).

## Status
Done: auth, commerce API, MCP server, Genie web app, eval script. Not built: preference memory, live order tracking, voice.

## AI usage log
Claude wrote the initial schema, seed script, safety rules, API and MCP server. (Add your own changes and checks here.)

## Run locally
Add `GEMINI_API_KEY` to `.env`, run `npm run dev`, open http://localhost:3000 and create an account.

## Evals
`npm run eval -- <app url>` writes results to `EVALS.md`.

## Run locally
Add `GEMINI_API_KEY` to `.env`, run `npm run dev`, open http://localhost:3000 and create an account.

## Evals
`npm run eval -- <app url>` writes results to `EVALS.md`.
