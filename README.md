# E-Wardrobe

A personal wardrobe app that runs on your own computer. Photograph your
clothes, let a local AI model tag them, and get outfit ideas.

- **Wardrobe**: add, edit and delete items. Filter by category, color and occasion.
- **AI tagging**: upload a photo and the category, colors, pattern and style tags are filled in for you. You can edit any of them.
- **Outfits**: pick an occasion (casual, office, party…) and get outfit suggestions with a short reason. Save the ones you like.
- **Saved outfits**: your kept outfits. If you later delete an item, the outfit is marked *incomplete* instead of breaking.
- **Should I buy this?**: upload a photo of something you're considering. You'll see how many of your items it works with, how many outfits it creates, and whether you already own something similar. Nothing is saved unless you choose "Add to wardrobe".

Everything stays local. Photos go in `backend/uploads/`, data goes in a SQLite file, and the AI runs in [Ollama](https://ollama.com) on your machine.

## Prerequisites

| Tool | Version | Check |
|---|---|---|
| Python | 3.9 or newer | `python3 --version` |
| Node.js | 18 or newer | `node --version` |
| Ollama | recent | `ollama --version` |
| Vision model | `qwen3-vl:8b-instruct` (default) | `ollama list` |

Download the model once. It's several GB:

```bash
ollama pull qwen3-vl:8b-instruct
```

## Setup

```bash
# Backend
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
cp .env.example .env          # optional: edit to change the model or timeout

# Frontend
cd ../frontend
npm install
```

## Running

You need three things running: Ollama, the backend and the frontend.

```bash
# 1. Ollama: start the Ollama app, or run:
ollama serve

# 2. Backend (http://127.0.0.1:8000)
cd backend
.venv/bin/uvicorn main:app --port 8000 --reload --env-file .env

# 3. Frontend (http://localhost:5173)
cd frontend
npm run dev
```

Open **http://localhost:5173**. The frontend's dev server forwards API calls
to the backend, so you don't need any CORS setup.

If you skipped creating `.env`, leave out `--env-file .env` and the defaults below are used.

## Configuration (`backend/.env`)

| Key | Default | What it does |
|---|---|---|
| `AI_BASE_URL` | `http://localhost:11434` | Where Ollama is running |
| `AI_MODEL` | `qwen3-vl:8b-instruct` | Vision model for tagging, outfits and the buy check |
| `AI_TIMEOUT` | `60` | Seconds to wait for a model reply before showing "AI unavailable" |

There are no secrets or API keys. `.env` is git-ignored, and `.env.example` is the template.
Restart the backend after changing `.env`.

## Swapping the model

1. Pull another **vision** model in Ollama. It must accept images. For example:
   `ollama pull llava:13b`
2. Set `AI_MODEL=llava:13b` in `backend/.env` and restart the backend.
3. Check `http://127.0.0.1:8000/health`. `"ai_model": true` means the model was found.

To use a different provider entirely, edit `backend/ai.py`. It's the only file
that talks to the model. Rewrite `_chat()` and `check_ai()` for the new API, and
everything else keeps working.

## Health check

`GET /health` reports whether the database and Ollama are reachable:

```json
{"database": true, "ai": true, "ai_model": true, "message": ""}
```

When Ollama or the model is missing, the app shows an amber banner at the top.
Adding, editing and browsing still work while it's down.

## Project layout

```
backend/
  main.py       API routes, upload checks, error handling, /health
  ai.py         The only code that talks to the AI model (Ollama)
  outfits.py    Rule-based outfit building, buy-check matching, color families
  models.py     Database tables: items, saved_outfits
  database.py   SQLite connection (wardrobe.db, created automatically)
  uploads/      Uploaded photos
frontend/
  src/pages/        One file per page
  src/components/   Shared UI pieces (cards, form fields, banners…)
  src/api.js        All calls to the backend
  src/ui.js         Shared styles (buttons, cards, grids)
```

## Troubleshooting

- **"Can't reach the server"**: the backend isn't running, or it's on a port other than 8000.
- **Amber "AI is unavailable" banner**: start Ollama, or run `ollama pull <model>`.
- **"took too long to respond"**: the model may still be loading the first time it's used. Try again, or raise `AI_TIMEOUT`.
- **iPhone photo rejected**: HEIC isn't supported. Export the photo as JPG, or set *Settings › Camera › Formats › Most Compatible*. JPG, PNG and WebP up to 10 MB are accepted.
- **A new page or endpoint gives 404 after updating the code**: restart both the backend and `npm run dev`.
