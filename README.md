# Healthcare Agent (AI Symptom Checker) — Kyra Joy Wawira Kariuki (669619)

A simple **AI healthcare agent** that chats with a user about symptoms, asks follow-up questions, and provides **possible causes**, **self-care tips**, and **when to seek medical help**.

✅ Uses a **free local LLM** via **Ollama** (default: `llama3.1`)  
✅ Backend: **FastAPI**  
✅ Frontend: **React (Vite)**  
✅ Remembers context using a **session_id** stored in the browser  
⚠️ **Not medical advice** and **not a diagnosis** — educational/demo use only

---

## Features

- Natural chat UI (full screen, modern design)
- Supports “messy” answers like:
  - “Pain is like a 5 and it started overtime after a night of drinking”
- Extracts key facts:
  - severity (1–10)
  - duration (e.g., “since yesterday”)
  - onset (gradual vs sudden)
  - trigger (e.g., alcohol)
- Basic safety triage:
  - Detects common **red flags** and advises urgent care
- Session memory:
  - Uses a persistent `session_id` so the agent stops repeating questions

---

## Project Structure

```txt
healthcare-agent/
  backend/
    app.py
    tools.py
    requirements.txt
    .venv/                 (created locally)
  frontend/
    index.html
    package.json
    src/
      App.jsx
      main.jsx
  notebooks/               (optional – for experiments)
  README.md
```

---

## Requirements

### Backend
- Python 3.10+ (works best with **3.10–3.12**)
- macOS / Windows / Linux

### Local LLM (free)
- Ollama installed and running

---

## 1) Setup Ollama (Free Local LLM)

### Install (macOS)
```bash
brew install ollama
```

### Start Ollama server (keep it running)
```bash
ollama serve
```

### Download the model
```bash
ollama pull llama3.1
```

### Check it’s running
```bash
curl http://127.0.0.1:11434/api/tags
```

If you see JSON output, you’re good ✅

> If you get a DNS error like `no such host`, fix your internet/DNS and try again.

---

## 2) Run Backend (FastAPI)

Open a terminal:

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app:app --reload --port 8000
```

Backend will run at:
- http://127.0.0.1:8000

### Quick test (cURL)

```bash
curl -X POST http://127.0.0.1:8000/chat   -H "Content-Type: application/json"   -d '{"session_id":"test123","message":"I have a headache since yesterday and it is like a 5 after drinking"}'
```

---

## 3) Run Frontend (React + Vite)

Open a new terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend will usually run at:
- http://localhost:5173

---

## Common Errors & Fixes

### ✅ “Backend error: I couldn’t reach the local model”
This means FastAPI can’t connect to Ollama.

Fix:
1. Make sure Ollama is running:
   ```bash
   ollama serve
   ```
2. Make sure the model is downloaded:
   ```bash
   ollama list
   ```
3. Restart backend:
   ```bash
   uvicorn app:app --reload --port 8000
   ```

---

### ✅ `zsh: command not found: ollama`
Ollama isn’t installed or not in PATH.

Fix:
```bash
brew install ollama
```

---

### ✅ Ollama pull fails: `no such host`
Your network/DNS can’t resolve Ollama download links.

Fix ideas:
- Try a different Wi-Fi / hotspot
- Set DNS to:
  - `1.1.1.1` (Cloudflare)
  - `8.8.8.8` (Google)
- Then retry:
  ```bash
  ollama pull llama3.1
  ```

---

## How the Agent Works (Simple Explanation)

1. User sends a message (React → FastAPI)
2. Backend:
   - checks for red flags
   - extracts symptom keyword (e.g., “headache”)
   - extracts facts from messy text (severity, duration, trigger)
   - sends the conversation + context to the local LLM via Ollama
3. LLM replies naturally and asks 1–3 follow-up questions
4. Memory is kept by using the same `session_id`

---

## Safety Notes (Important)

This agent is for **education/demo only**:
- It is **NOT medical advice**
- It is **NOT a diagnosis**
- It should never replace a real clinician
- If symptoms are severe or urgent, seek professional help

---

## Customization Ideas (Optional Improvements)

- Add more symptoms to `SUPPORTED_SYMPTOMS` in `backend/tools.py`
- Add a `/reset-session` endpoint instead of reloading the page
- Add a database for logging conversations (for learning only)
- Add RAG with trusted medical sources (WHO/CDC) for safer suggestions
- Deploy with Docker + Nginx

---

## Author

**Kyra Joy Wawira Kariuki**  
**Student ID: 669619**
