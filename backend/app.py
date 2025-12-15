from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import ollama

from tools import (
    check_red_flags,
    extract_symptom_from_text,
    symptom_lookup,
    list_supported_symptoms,
    extract_facts_from_text,
)

app = FastAPI(title="Healthcare Agent API (Simple + Memory + Natural)")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ✅ Free local model via Ollama
MODEL = "llama3.1"  # switch later if you want: "mistral-nemo", "qwen2.5:7b", etc.

# ✅ In-memory sessions (fine for demo; resets when server restarts)
SESSIONS = {}


class ChatIn(BaseModel):
    session_id: str
    message: str


SYSTEM = """You are a friendly healthcare symptom-checker assistant.

GOAL:
Help the user describe symptoms clearly, ask the right follow-up questions, then give
possible causes, simple self-care, and when to seek medical help.

TONE:
- Sound human, warm, and calm (not robotic).
- Use simple words.
- Use short messages.
- Ask 1–3 questions at a time (not 6 at once).
- Don’t repeat questions the user already answered.

SAFETY:
- Always include: "This is not medical advice and not a diagnosis."
- Never give medicine dosages or prescriptions.
- If red flags: stop and tell them to seek urgent care immediately.

STRUCTURE:
1) Start with a short supportive line (1 sentence).
2) Ask 1–3 clarifying questions.
3) After enough info, give:
   - Possible causes (bullets, cautious wording)
   - Self-care (bullets)
   - When to see a doctor/urgent help (bullets)
"""


@app.get("/")
def root():
    return {"status": "ok", "message": "Healthcare Agent API running (Simple + Memory + Natural)"}


@app.post("/chat")
def chat(body: ChatIn):
    session_id = (body.session_id or "").strip()
    user_text = (body.message or "").strip()

    if not session_id:
        return {"reply": "Please refresh the page (missing session id)."}
    if not user_text:
        return {"reply": "Tell me your main symptom and how long you’ve had it. (This is not medical advice.)"}

    # 1) Red flag check
    triage = check_red_flags(user_text)
    if triage["has_red_flag"]:
        return {
            "reply": (
                "This is not medical advice and not a diagnosis.\n\n"
                "⚠️ Your message includes warning signs that could be serious.\n"
                "Please seek urgent medical help now (ER/ambulance/urgent care).\n"
                "If you can, call your local emergency number or go to the nearest hospital."
            )
        }

    # 2) Load session state
    state = SESSIONS.get(session_id, {"history": [], "symptom": "", "facts": {}})

    # 3) Extract facts from messy messages and store them (severity, duration, onset, triggers)
    new_facts = extract_facts_from_text(user_text)
    if new_facts:
        state["facts"].update(new_facts)

    # 4) Detect symptom from the message; else keep previous symptom
    extracted = extract_symptom_from_text(user_text)
    if extracted["found"]:
        state["symptom"] = extracted["symptom"]

    symptom = state.get("symptom", "")
    facts = state.get("facts", {})

    # 5) Tool context for model
    facts_line = f"KNOWN FACTS (extracted from user): {facts}\n"

    if symptom:
        info = symptom_lookup(symptom)
        tool_context = (
            facts_line
            + f"CURRENT SYMPTOM KEYWORD: {symptom}\n"
            + f"SYMPTOM_DB_INFO: {info}\n"
            + "If the user already gave severity/duration/onset/trigger, do NOT ask again.\n"
        )
    else:
        tool_context = (
            facts_line
            + "NO SYMPTOM KEYWORD DETECTED YET.\n"
            + f"SUPPORTED SYMPTOMS: {list_supported_symptoms()}\n"
            + "Ask the user to pick one symptom keyword or describe the main symptom clearly.\n"
        )

    # 6) Save user message to history
    state["history"].append({"role": "user", "content": user_text})

    # 7) Build messages (keep it short; last 10 turns)
    messages = [
        {"role": "system", "content": SYSTEM},
        {
            "role": "system",
            "content": (
                "IMPORTANT:\n"
                "- Ask only 1–3 questions now.\n"
                "- Don’t repeat questions already answered.\n"
                "- Use TOOL CONTEXT.\n"
                "- If you already have enough info, move to causes + self-care + when to seek help.\n"
            ),
        },
        {"role": "system", "content": f"TOOL CONTEXT:\n{tool_context}"},
    ]
    messages.extend(state["history"][-10:])

    # 8) Call Ollama
    try:
        resp = ollama.chat(model=MODEL, messages=messages)
        reply = resp["message"]["content"]
    except Exception as e:
        return {
            "reply": (
                "Backend error: I couldn’t reach the local model.\n"
                "Make sure Ollama is running and the model is downloaded.\n\n"
                f"Details: {e}"
            )
        }

    # 9) Save assistant reply + session
    state["history"].append({"role": "assistant", "content": reply})
    SESSIONS[session_id] = state

    return {"reply": reply}
