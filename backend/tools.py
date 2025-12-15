import re

# --- Red flag phrases (basic safety triage) ---
RED_FLAG_PATTERNS = [
    r"chest pain",
    r"trouble breathing",
    r"can't breathe",
    r"shortness of breath",
    r"fainting",
    r"passed out",
    r"seizure",
    r"severe bleeding",
    r"vomiting blood",
    r"blood in vomit",
    r"worst headache of my life",
    r"sudden severe headache",
    r"stiff neck",
    r"confusion",
    r"slurred speech",
    r"weakness on one side",
    r"face drooping",
    r"loss of vision",
    r"suicidal",
    r"kill myself",
    r"self harm",
]


# --- Simple symptom keyword mapping ---
# You can expand this list as your project grows (still "simple", but realistic enough).
SUPPORTED_SYMPTOMS = {
    "headache": {
        "questions": [
            "How long have you had it (hours/days)?",
            "How severe is it from 1–10?",
            "Did it start suddenly or build up gradually?",
            "Any nausea, vomiting, or sensitivity to light?",
            "Any fever, stiff neck, confusion, or fainting?",
            "Did anything trigger it (stress, dehydration, alcohol, lack of sleep)?",
        ],
        "possible_causes": [
            "Dehydration or lack of sleep",
            "Stress or tension headache",
            "Hangover (after alcohol)",
            "Migraine (especially if nausea/light sensitivity)",
            "Sinus congestion (if you also have facial pressure/cold symptoms)",
        ],
        "self_care": [
            "Drink water and rest in a quiet, dark room",
            "Try a cool compress on your forehead",
            "Eat something light if you haven’t eaten",
            "Avoid alcohol and bright screens for a while",
        ],
        "when_to_seek_help": [
            "If it’s the worst headache of your life or came on suddenly",
            "If you have fever + stiff neck, confusion, fainting, or weakness",
            "If you hit your head recently and symptoms worsen",
            "If it lasts more than 2–3 days or keeps coming back often",
        ],
    },
    "fever": {
        "questions": [
            "How high is the temperature (if you know)?",
            "How long has it been going on?",
            "Any cough, sore throat, body aches, diarrhea, or rash?",
            "Are you drinking fluids and able to keep food down?",
        ],
        "possible_causes": [
            "Common viral infection (cold/flu)",
            "Stomach bug (if nausea/diarrhea present)",
            "Other infection (depending on symptoms)",
        ],
        "self_care": [
            "Rest and drink fluids",
            "Monitor temperature and symptoms",
            "Seek medical advice if it worsens",
        ],
        "when_to_seek_help": [
            "If fever is very high or lasts > 3 days",
            "If there is difficulty breathing, confusion, rash, or severe pain",
            "If the person is very young, elderly, or immunocompromised",
        ],
    },
    "stomach pain": {
        "questions": [
            "Where is the pain (upper/lower, left/right, middle)?",
            "How long has it been happening?",
            "Any vomiting, diarrhea, fever, or blood in stool?",
            "Did you eat anything unusual recently?",
        ],
        "possible_causes": [
            "Indigestion or gastritis",
            "Food poisoning or stomach virus",
            "Constipation",
        ],
        "self_care": [
            "Small sips of water and light foods",
            "Rest and avoid oily/spicy foods",
        ],
        "when_to_seek_help": [
            "Severe pain, persistent vomiting, or dehydration",
            "Blood in stool/vomit",
            "Pain that moves to lower right abdomen or worsens quickly",
        ],
    },
}


def list_supported_symptoms():
    return sorted(list(SUPPORTED_SYMPTOMS.keys()))


def symptom_lookup(symptom: str) -> dict:
    s = (symptom or "").strip().lower()
    if s not in SUPPORTED_SYMPTOMS:
        return {
            "found": False,
            "symptom": s,
            "supported_symptoms": list_supported_symptoms(),
        }
    return {"found": True, "symptom": s, **SUPPORTED_SYMPTOMS[s]}


def check_red_flags(user_text: str) -> dict:
    t = (user_text or "").lower()
    for pat in RED_FLAG_PATTERNS:
        if re.search(pat, t):
            return {"has_red_flag": True, "match": pat}
    return {"has_red_flag": False, "match": None}


def extract_symptom_from_text(user_text: str) -> dict:
    """
    Very lightweight symptom detection: check if any supported symptom keyword appears.
    """
    t = (user_text or "").lower()
    for sym in SUPPORTED_SYMPTOMS.keys():
        if sym in t:
            return {"found": True, "symptom": sym}
    return {"found": False, "symptom": ""}


def extract_facts_from_text(text: str) -> dict:
    """
    Extract simple structured facts from messy natural language.
    This helps the agent handle responses like:
    'Its severity is like a 5 and it started overtime after a night of drinking'
    """
    t = (text or "").lower()
    facts = {}

    # Severity (1–10): "5", "5/10", "like a 5", "severity is 6"
    m = re.search(r"(?:severity|pain|rate|rated|like)\s*(?:is|=|:)?\s*(\d{1,2})\s*(?:/10)?", t)
    if not m:
        m = re.search(r"\b(\d{1,2})\s*/\s*10\b", t)
    if not m:
        m = re.search(r"\blike a\s*(\d{1,2})\b", t)

    if m:
        try:
            sev = int(m.group(1))
            if 1 <= sev <= 10:
                facts["severity"] = sev
        except Exception:
            pass

    # Duration: "for a day", "for 2 days", "since yesterday", "since last night"
    if "since yesterday" in t:
        facts["duration"] = "since yesterday"
    elif "since last night" in t:
        facts["duration"] = "since last night"
    else:
        m = re.search(r"\bfor\s+(\d+)\s*(day|days|hour|hours|week|weeks)\b", t)
        if m:
            facts["duration"] = f"for {m.group(1)} {m.group(2)}"
        elif re.search(r"\bfor\s+a\s+day\b", t):
            facts["duration"] = "for 1 day"

    # Onset: gradual vs sudden
    if any(k in t for k in ["gradual", "gradually", "overtime", "over time", "slowly", "built up"]):
        facts["onset"] = "gradual"
    if any(k in t for k in ["sudden", "suddenly", "all of a sudden", "instantly"]):
        facts["onset"] = "sudden"

    # Trigger: alcohol
    if any(k in t for k in ["after drinking", "after a night of drinking", "drank", "alcohol", "hangover"]):
        facts["trigger"] = "alcohol"

    # Trigger: dehydration / sleep
    if any(k in t for k in ["dehydrated", "didn't drink water", "no water"]):
        facts["trigger_dehydration"] = True
    if any(k in t for k in ["no sleep", "didn't sleep", "lack of sleep", "slept late"]):
        facts["trigger_sleep"] = True

    return facts
