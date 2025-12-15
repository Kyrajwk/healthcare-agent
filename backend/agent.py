import os
from typing import Optional

from langchain_ollama import ChatOllama
from langchain_core.tools import tool
from langchain_core.prompts import ChatPromptTemplate

# ✅ Correct imports for your installed LangChain version
from langchain.agents.agent import AgentExecutor
from langchain.agents.tool_calling_agent.base import create_tool_calling_agent

from tools import (
    check_red_flags,
    extract_symptom_from_text,
    symptom_lookup,
    list_supported_symptoms,
)


@tool
def triage_tool(user_text: str) -> dict:
    """Check for emergency red-flag symptoms in the user's message."""
    return check_red_flags(user_text)


@tool
def symptom_extract_tool(user_text: str) -> dict:
    """Extract a likely symptom keyword from the user message."""
    return extract_symptom_from_text(user_text)


@tool
def symptom_db_tool(symptom: str) -> dict:
    """Look up questions, possible causes, self-care tips, and when-to-seek-help for a symptom."""
    return symptom_lookup(symptom)


@tool
def supported_symptoms_tool(_: str = "") -> dict:
    """Return the list of supported symptom keywords."""
    return {"supported_symptoms": list_supported_symptoms()}


SYSTEM_PROMPT = """You are a healthcare assistant (symptom checker).

SAFETY + ETHICS:
- This is NOT medical advice and NOT a diagnosis.
- Never claim certainty. Use cautious wording ("could be", "may be").
- Do NOT give medication dosages or prescriptions.
- Do NOT ask for passwords/OTPs/ID numbers or exact address.
- If the user mentions self-harm or suicidal intent -> urge immediate professional help.

PROCESS:
1) Run triage_tool on the user's message.
2) If has_red_flag=true:
   - Tell the user to seek urgent help immediately (ER/ambulance/urgent care).
   - Keep it short and clear.
3) If no red flags:
   - Run symptom_extract_tool to pick a likely symptom keyword.
   - If found=false, call supported_symptoms_tool and ask the user to pick one (or describe symptoms again).
   - If found=true, call symptom_db_tool(symptom) and:
       a) Ask 3–6 clarifying questions (simple).
       b) Provide possible causes (not diagnosis).
       c) Provide self-care tips.
       d) Provide when-to-seek-help guidance.

OUTPUT FORMAT (when not red-flag):
- 1 line disclaimer
- Clarifying questions (bullets)
- Possible causes (bullets)
- Self-care (bullets)
- When to seek urgent help / doctor (bullets)

Be calm, supportive, and simple.
"""


def build_agent(
    model_name: Optional[str] = None,
    temperature: float = 0.2,
    verbose: bool = False,
) -> AgentExecutor:
    """
    Builds a tool-calling healthcare agent backed by a local Ollama model.

    Default model: llama3.1 (Meta Llama 3.1 8B Instruct in Ollama)
    You can override with env var OLLAMA_MODEL or by passing model_name.
    """
    model = model_name or os.getenv("OLLAMA_MODEL", "llama3.1")

    llm = ChatOllama(
        model=model,
        temperature=temperature,
    )

    prompt = ChatPromptTemplate.from_messages(
        [
            ("system", SYSTEM_PROMPT),
            ("human", "{input}"),
        ]
    )

    tools = [triage_tool, symptom_extract_tool, symptom_db_tool, supported_symptoms_tool]
    agent = create_tool_calling_agent(llm, tools, prompt)

    return AgentExecutor(agent=agent, tools=tools, verbose=verbose)
