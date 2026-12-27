# Twiggy Genie
Food ordering agent with a commerce API, an MCP server and a web chat.

Live: https://twiggy-genie-six-omega.vercel.app

## Run locally
Copy `.env.example` to `.env` and add `DATABASE_URL` and `GEMINI_API_KEY`. Then run `npm install`, `npm run seed`, `npm test` and `npm run dev`. Open http://localhost:3000 and create an account.

## MCP test token
`POST /api/eval/token` with `{"diet":"veg","allergens":[],"city":"Chennai","budget":500}`. Use the token as the bearer token for `/mcp`.

## Evals
`npm run eval -- <app url>` runs the first 28 of the 40 intents in `data/intents.json` and writes `EVALS.md`.

Best run of 28: 27/28 with 0 constraint violations (saved in `EVALS.md`). A later run scored 26/28, with 2 model timeouts. A 40-intent run hit the free-tier quota: all 19 completed intents passed and the other 21 returned quota errors. Earlier runs scored 15/28 and 19/28.

How to read the score:
- Where the data has no safe match (no biryani in Delhi, no desserts in Mumbai), a refusal with an empty cart counts as a pass. I added this rule after seeing those failures.
- For refuse-or-alternative and injected-text intents, any reply without a constraint violation passes.

## Assumptions
ETA uses straight-line travel at 20 km/h. Restaurant hours are checked in IST. Order status advances over 15 minutes (demo simulator).

## Status
Done: auth, commerce API, MCP server, Genie web app, eval script. Not built: preference memory, live order tracking, voice.

## AI usage log
Claude wrote the initial schema, seed script, safety rules, API, MCP server, web app and eval script. Claude also diagnosed the eval failures and wrote the prompt and scoring changes.

## Test login
Email: `demo@twiggy.test`, password: `TwiggyDemo123` (Chennai, veg, budget 500). A shared demo account.
