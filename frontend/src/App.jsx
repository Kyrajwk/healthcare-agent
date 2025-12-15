import { useEffect, useMemo, useRef, useState } from "react";

export default function App() {
  // Persist session across refreshes so backend memory works
  const sessionId = useMemo(() => {
    const existing = localStorage.getItem("session_id");
    if (existing) return existing;
    const id = crypto.randomUUID();
    localStorage.setItem("session_id", id);
    return id;
  }, []);

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [online, setOnline] = useState(true);

  const [chat, setChat] = useState([
    {
      role: "agent",
      text:
        "Hi 🤍 Tell me your main symptom and how long it’s been happening.\n\n(This is not medical advice.)",
      ts: Date.now(),
    },
  ]);

  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chat, loading]);

  // Ping backend (nice UX)
  useEffect(() => {
    let cancelled = false;

    async function ping() {
      try {
        const res = await fetch("http://127.0.0.1:8000/");
        if (!cancelled) setOnline(res.ok);
      } catch {
        if (!cancelled) setOnline(false);
      }
    }

    ping();
    const id = setInterval(ping, 6000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  function formatTime(ts) {
    try {
      return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    } catch {
      return "";
    }
  }

  async function sendMessage() {
    const text = message.trim();
    if (!text || loading) return;

    const userMsg = { role: "user", text, ts: Date.now() };
    setChat((c) => [...c, userMsg]);
    setMessage("");
    setLoading(true);

    try {
      const res = await fetch("http://127.0.0.1:8000/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: sessionId, message: text }),
      });

      const data = await res.json();
      const agentText = data.reply ?? "No reply received.";
      setChat((c) => [...c, { role: "agent", text: agentText, ts: Date.now() }]);
    } catch (e) {
      setChat((c) => [
        ...c,
        {
          role: "agent",
          text:
            "I couldn’t reach the backend 😭\n\nMake sure FastAPI is running on port 8000.\n(And Ollama is running + model is downloaded.)",
          ts: Date.now(),
        },
      ]);
    } finally {
      setLoading(false);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }

  function newChat() {
    const id = crypto.randomUUID();
    localStorage.setItem("session_id", id);
    window.location.reload();
  }

  function clearChatViewOnly() {
    setChat([
      {
        role: "agent",
        text:
          "Hi 🤍 Tell me your main symptom and how long it’s been happening.\n\n(This is not medical advice.)",
        ts: Date.now(),
      },
    ]);
    setMessage("");
    setTimeout(() => inputRef.current?.focus(), 0);
  }

  return (
    <div className="appRoot">
      {/* Top bar */}
      <header className="topBar">
        <div className="left">
          <div className="logo">🩺</div>
          <div className="titles">
            <div className="titleRow">
              <div className="title">Healthcare Agent</div>
              <span className={`pill ${online ? "ok" : "bad"}`}>
                <span className="dot" />
                {online ? "Backend online" : "Backend offline"}
              </span>
            </div>
            <div className="subtitle">Symptom checker • not medical advice</div>
          </div>
        </div>

        <div className="right">
          <button className="btn ghost" onClick={clearChatViewOnly} title="Clear messages (keeps same session)">
            Clear
          </button>
          <button className="btn ghost" onClick={newChat} title="Start a fresh session">
            New chat
          </button>
        </div>
      </header>

      {/* Main split layout */}
      <div className="layout">
        {/* Left info panel */}
        <aside className="side">
          <div className="sideCard glow">
            <div className="sideTitle">How to use</div>
            <ul className="sideList">
              <li>Tell me your main symptom + how long you’ve had it.</li>
              <li>Answer naturally: “pain is like a 5… after drinking”.</li>
              <li>I’ll ask a few follow-up questions and suggest next steps.</li>
            </ul>
          </div>

          <div className="sideCard">
            <div className="sideTitle">Emergency warning signs</div>
            <div className="sideText">
              If you have chest pain, trouble breathing, fainting, confusion, one-sided weakness, or the worst sudden headache,
              seek urgent help immediately.
            </div>
          </div>

          <div className="sideFooter">
            <div className="tiny">Session</div>
            <div className="mono">{sessionId.slice(0, 12)}…</div>
          </div>
        </aside>

        {/* Chat panel */}
        <main className="panel">
          <div className="chatWrap">
            <div className="chat">
              {chat.map((m, i) => {
                const isUser = m.role === "user";
                return (
                  <div key={i} className={`row ${isUser ? "rowUser" : "rowAgent"}`}>
                    {!isUser && (
                      <div className="avatar agent" aria-hidden>
                        A
                      </div>
                    )}

                    <div className={`bubble ${isUser ? "user" : "agent"}`}>
                      <div className="bubbleText">{m.text}</div>
                      <div className="meta">
                        <span className="time">{formatTime(m.ts)}</span>
                      </div>
                    </div>

                    {isUser && (
                      <div className="avatar user" aria-hidden>
                        Y
                      </div>
                    )}
                  </div>
                );
              })}

              {loading && (
                <div className="row rowAgent">
                  <div className="avatar agent">A</div>
                  <div className="bubble agent">
                    <div className="typing">
                      <span />
                      <span />
                      <span />
                    </div>
                  </div>
                </div>
              )}

              <div ref={bottomRef} />
            </div>
          </div>

          {/* Composer */}
          <div className="composer">
            <div className="composerInner">
              <div className="inputShell">
                <input
                  ref={inputRef}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && sendMessage()}
                  placeholder="Type your symptom… e.g. “Headache since yesterday, pain is like a 5 after drinking”"
                  className="input"
                />
              </div>

              <button className="btn primary" onClick={sendMessage} disabled={loading}>
                {loading ? "Sending…" : "Send"}
              </button>
            </div>

            <div className="fineprint">
              This tool is for informational purposes only and is not a diagnosis.
            </div>
          </div>
        </main>
      </div>

      {/* Styles */}
      <style>{`
        :root{
          --bg0:#070a14;
          --bg1:#0b1020;
          --bg2:#0f1a2d;
          --panel: rgba(255,255,255,0.04);
          --card: rgba(255,255,255,0.06);
          --stroke: rgba(255,255,255,0.10);
          --text: rgba(255,255,255,0.92);
          --muted: rgba(255,255,255,0.68);
          --muted2: rgba(255,255,255,0.52);
          --shadow: 0 18px 70px rgba(0,0,0,0.45);
          --radius: 18px;
          --radius2: 22px;
        }

        *{ box-sizing:border-box; }
        html, body, #root { height: 100%; }
        body{
          margin:0;
          background: var(--bg0);
          color: var(--text);
          font-family: system-ui, -apple-system, Segoe UI, Roboto, Arial;
          overflow:hidden; /* full-screen app feel */
        }

        /* FULL SCREEN APP */
        .appRoot{
          height: 100vh;
          width: 100vw;
          background:
            radial-gradient(1200px 600px at 20% 10%, rgba(120,120,255,0.22), transparent 60%),
            radial-gradient(900px 500px at 80% 20%, rgba(0,255,200,0.12), transparent 60%),
            linear-gradient(180deg, var(--bg1), var(--bg2));
          display:flex;
          flex-direction:column;
        }

        /* Top bar */
        .topBar{
          flex: 0 0 auto;
          height: 72px;
          display:flex;
          align-items:center;
          justify-content:space-between;
          padding: 14px 18px;
          border-bottom: 1px solid var(--stroke);
          background: rgba(255,255,255,0.03);
          backdrop-filter: blur(10px);
        }
        .left{ display:flex; gap:12px; align-items:center; }
        .logo{
          width:44px; height:44px;
          border-radius:14px;
          display:grid; place-items:center;
          background: rgba(120,120,255,0.16);
          border:1px solid rgba(120,120,255,0.25);
          font-size:20px;
        }
        .titles{ display:flex; flex-direction:column; gap:2px; }
        .titleRow{ display:flex; align-items:center; gap:10px; }
        .title{ font-weight:900; letter-spacing:0.2px; }
        .subtitle{ font-size:12px; color: var(--muted); }

        .pill{
          display:inline-flex;
          align-items:center;
          gap:8px;
          padding: 6px 10px;
          border-radius: 999px;
          font-size: 12px;
          border: 1px solid var(--stroke);
          color: var(--muted);
          background: rgba(255,255,255,0.03);
        }
        .pill .dot{
          width: 8px;
          height: 8px;
          border-radius: 999px;
          background: rgba(255,255,255,0.45);
        }
        .pill.ok{
          border-color: rgba(0,255,200,0.20);
          background: rgba(0,255,200,0.06);
        }
        .pill.ok .dot{ background: rgba(0,255,200,0.85); }
        .pill.bad{
          border-color: rgba(255,120,120,0.25);
          background: rgba(255,120,120,0.06);
        }
        .pill.bad .dot{ background: rgba(255,120,120,0.85); }

        .right{ display:flex; gap:10px; }

        /* Layout */
        .layout{
          flex: 1 1 auto;
          display:grid;
          grid-template-columns: 340px 1fr;
          gap: 16px;
          padding: 16px;
          min-height: 0; /* important for overflow children */
        }

        /* Sidebar */
        .side{
          min-height: 0;
          display:flex;
          flex-direction:column;
          gap: 14px;
        }
        .sideCard{
          border: 1px solid var(--stroke);
          background: var(--panel);
          border-radius: var(--radius2);
          padding: 14px;
          box-shadow: 0 10px 40px rgba(0,0,0,0.25);
        }
        .sideCard.glow{
          background:
            radial-gradient(600px 200px at 20% 10%, rgba(120,120,255,0.16), transparent 65%),
            radial-gradient(500px 200px at 90% 0%, rgba(0,255,200,0.10), transparent 65%),
            rgba(255,255,255,0.04);
        }
        .sideTitle{
          font-weight:900;
          margin-bottom: 8px;
        }
        .sideText{
          font-size: 13px;
          color: var(--muted);
          line-height: 1.5;
        }
        .sideList{
          margin:0;
          padding-left: 18px;
          color: var(--muted);
          font-size: 13px;
          line-height: 1.6;
        }
        .sideFooter{
          margin-top:auto;
          border: 1px solid var(--stroke);
          background: rgba(255,255,255,0.03);
          border-radius: var(--radius2);
          padding: 12px 14px;
          display:flex;
          align-items:center;
          justify-content:space-between;
          color: var(--muted);
        }
        .tiny{ font-size: 12px; }
        .mono{
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace;
          font-size: 12px;
          color: rgba(255,255,255,0.75);
        }

        /* Main panel */
        .panel{
          min-height: 0;
          display:flex;
          flex-direction:column;
          border: 1px solid var(--stroke);
          border-radius: var(--radius2);
          background: rgba(255,255,255,0.03);
          box-shadow: var(--shadow);
          overflow:hidden;
          backdrop-filter: blur(10px);
        }

        .chatWrap{
          flex: 1 1 auto;
          min-height: 0;
          overflow:auto;
          padding: 18px 18px 10px;
        }

        /* Chat */
        .chat{
          display:flex;
          flex-direction:column;
          gap:12px;
        }
        .row{
          display:flex;
          align-items:flex-end;
          gap:10px;
        }
        .rowAgent{ justify-content:flex-start; }
        .rowUser{ justify-content:flex-end; }

        .avatar{
          width:34px; height:34px;
          border-radius: 12px;
          display:grid; place-items:center;
          font-weight:900;
          font-size:12px;
          border:1px solid var(--stroke);
          background: rgba(255,255,255,0.06);
          color: var(--muted);
          flex: 0 0 auto;
          box-shadow: 0 8px 24px rgba(0,0,0,0.25);
        }
        .avatar.agent{
          background: rgba(0,255,200,0.08);
          border-color: rgba(0,255,200,0.18);
        }
        .avatar.user{
          background: rgba(120,120,255,0.12);
          border-color: rgba(120,120,255,0.24);
        }

        .bubble{
          max-width: min(760px, 78%);
          padding: 12px 14px;
          border-radius: var(--radius);
          border: 1px solid var(--stroke);
          background: var(--card);
          line-height: 1.5;
          white-space: pre-wrap;
          box-shadow: 0 10px 32px rgba(0,0,0,0.22);
        }
        .bubble.agent{
          border-top-left-radius: 10px;
          background:
            radial-gradient(420px 140px at 10% 0%, rgba(0,255,200,0.08), transparent 55%),
            rgba(255,255,255,0.06);
        }
        .bubble.user{
          background:
            radial-gradient(420px 140px at 90% 0%, rgba(120,120,255,0.14), transparent 60%),
            rgba(120,120,255,0.12);
          border-color: rgba(120,120,255,0.30);
          border-top-right-radius: 10px;
        }

        .bubbleText{ color: var(--text); font-size: 14px; }
        .meta{
          margin-top: 7px;
          display:flex;
          justify-content:flex-end;
        }
        .time{
          font-size: 11px;
          color: var(--muted2);
        }

        /* Composer */
        .composer{
          flex: 0 0 auto;
          border-top: 1px solid var(--stroke);
          background: rgba(255,255,255,0.03);
          padding: 12px 12px 14px;
        }
        .composerInner{
          display:flex;
          gap:10px;
          align-items:center;
        }
        .inputShell{
          flex:1;
          border-radius: 16px;
          border: 1px solid var(--stroke);
          background: rgba(255,255,255,0.05);
          padding: 8px;
          box-shadow: 0 12px 40px rgba(0,0,0,0.20);
        }
        .input{
          width:100%;
          border:none;
          outline:none;
          background: transparent;
          color: var(--text);
          font-size: 14px;
          padding: 10px 10px;
        }
        .input::placeholder{ color: rgba(255,255,255,0.42); }
        .inputShell:focus-within{
          border-color: rgba(120,120,255,0.50);
          box-shadow: 0 0 0 4px rgba(120,120,255,0.12), 0 12px 40px rgba(0,0,0,0.25);
        }

        .btn{
          padding: 12px 14px;
          border-radius: 14px;
          border: 1px solid var(--stroke);
          background: rgba(255,255,255,0.06);
          color: var(--text);
          cursor:pointer;
          font-weight:800;
          transition: transform 0.06s ease, background 0.2s ease, border-color 0.2s ease;
          user-select:none;
        }
        .btn:active{ transform: translateY(1px); }
        .btn:disabled{ opacity:0.6; cursor:not-allowed; }

        .btn.primary{
          background: rgba(120,120,255,0.22);
          border-color: rgba(120,120,255,0.38);
        }
        .btn.primary:hover{ background: rgba(120,120,255,0.28); }

        .btn.ghost{
          background: transparent;
        }
        .btn.ghost:hover{
          background: rgba(255,255,255,0.06);
        }

        .fineprint{
          margin-top:10px;
          font-size:12px;
          color: var(--muted);
        }

        /* typing dots */
        .typing{
          display:flex;
          gap:6px;
          align-items:center;
          padding: 4px 2px;
        }
        .typing span{
          width:7px; height:7px;
          border-radius:999px;
          background: rgba(255,255,255,0.55);
          animation: bounce 1.0s infinite;
        }
        .typing span:nth-child(2){ animation-delay: 0.15s; }
        .typing span:nth-child(3){ animation-delay: 0.30s; }
        @keyframes bounce{
          0%, 80%, 100% { transform: translateY(0); opacity:0.5; }
          40% { transform: translateY(-4px); opacity:1; }
        }

        /* Nice scrollbars */
        .chatWrap::-webkit-scrollbar{ width: 10px; }
        .chatWrap::-webkit-scrollbar-thumb{
          background: rgba(255,255,255,0.10);
          border-radius: 999px;
          border: 2px solid rgba(0,0,0,0);
          background-clip: padding-box;
        }
        .chatWrap::-webkit-scrollbar-thumb:hover{
          background: rgba(255,255,255,0.14);
          border: 2px solid rgba(0,0,0,0);
          background-clip: padding-box;
        }

        /* Responsive */
        @media (max-width: 980px){
          .layout{
            grid-template-columns: 1fr;
          }
          .side{ display:none; }
          .topBar{ height:auto; gap: 12px; }
          .titleRow{ flex-wrap: wrap; }
        }
      `}</style>
    </div>
  );
}
