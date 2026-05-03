import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";

// ─── Fonts via @import ──────────────────────────────────────
const GlobalStyle = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Special+Elite&family=Rajdhani:wght@400;600;700&family=Share+Tech+Mono&display=swap');

    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

    :root {
      --bg:        #0a0c10;
      --surface:   #0f1318;
      --border:    #1e2530;
      --amber:     #f5a623;
      --amber-dim: #b87b18;
      --red:       #e53e3e;
      --green:     #38a169;
      --muted:     #4a5568;
      --text:      #cbd5e0;
      --text-dim:  #718096;
      --font-mono: 'Share Tech Mono', monospace;
      --font-deco: 'Special Elite', cursive;
      --font-ui:   'Rajdhani', sans-serif;
    }

    body { background: var(--bg); color: var(--text); }

    textarea:focus { outline: none; }
    textarea::placeholder { color: var(--muted); }

    ::-webkit-scrollbar { width: 4px; }
    ::-webkit-scrollbar-thumb { background: var(--border); border-radius: 4px; }

    .scanline {
      background: repeating-linear-gradient(
        0deg,
        transparent,
        transparent 2px,
        rgba(0,0,0,0.08) 2px,
        rgba(0,0,0,0.08) 4px
      );
      pointer-events: none;
    }

    @keyframes flicker {
      0%,100% { opacity:1; } 92% { opacity:1; } 93% { opacity:0.85; } 94% { opacity:1; } 96% { opacity:0.9; } 97% { opacity:1; }
    }
    @keyframes pulse-border {
      0%,100% { box-shadow: 0 0 0 0 rgba(245,166,35,0); }
      50% { box-shadow: 0 0 0 4px rgba(245,166,35,0.12); }
    }
    @keyframes stamp-in {
      0%   { transform: scale(3) rotate(-15deg); opacity:0; }
      60%  { transform: scale(0.95) rotate(-15deg); opacity:1; }
      80%  { transform: scale(1.05) rotate(-15deg); }
      100% { transform: scale(1) rotate(-15deg); opacity:1; }
    }
    @keyframes typewriter {
      from { width: 0; }
      to   { width: 100%; }
    }
    @keyframes blink { 50% { opacity:0; } }
    @keyframes grain {
      0%,100% { transform: translate(0,0); }
      10% { transform: translate(-1%,-2%); }
      30% { transform: translate(1%,2%); }
      50% { transform: translate(-2%,1%); }
      70% { transform: translate(2%,-1%); }
      90% { transform: translate(-1%,2%); }
    }
  `}</style>
);

// ─── Noise Texture overlay ─────────────────────────────────
const NoiseLayer = () => (
  <div style={{
    position: "fixed", inset: 0, zIndex: 0, pointerEvents: "none",
    backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.04'/%3E%3C/svg%3E")`,
    backgroundRepeat: "repeat", backgroundSize: "200px",
    animation: "grain 0.5s steps(1) infinite", opacity: 0.6
  }} />
);

// ─── Grid background ───────────────────────────────────────
const GridBg = () => (
  <div style={{
    position: "fixed", inset: 0, zIndex: 0, pointerEvents: "none",
    backgroundImage: `
      linear-gradient(rgba(245,166,35,0.03) 1px, transparent 1px),
      linear-gradient(90deg, rgba(245,166,35,0.03) 1px, transparent 1px)`,
    backgroundSize: "60px 60px"
  }} />
);

// ─── Redaction bar ─────────────────────────────────────────
const Redacted = ({ w = "80px" }) => (
  <span style={{
    display: "inline-block", width: w, height: "14px",
    background: "#1a1e26", border: "1px solid #2d3748",
    borderRadius: "2px", verticalAlign: "middle"
  }} />
);

// ─── Classification badge ──────────────────────────────────
const ClassBadge = ({ label, color }) => (
  <span style={{
    fontFamily: "var(--font-mono)", fontSize: "9px", letterSpacing: "3px",
    padding: "3px 8px", border: `1px solid ${color}`,
    color, borderRadius: "2px", textTransform: "uppercase"
  }}>{label}</span>
);

// ─── LIME bar chart ────────────────────────────────────────
const LimeChart = ({ data }) => {
  const max = Math.max(...data.map(d => Math.abs(d.weight)), 0.0001);
  return (
    <div style={{ fontFamily: "var(--font-mono)", fontSize: "11px" }}>
      {data.map((d, i) => {
        const pct = Math.abs(d.weight) / max * 100;
        const isPos = d.weight > 0;
        const color = isPos ? "var(--green)" : "var(--red)";
        return (
          <motion.div key={i}
            initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.06 }}
            style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px" }}
          >
            <span style={{
              color: "var(--text-dim)", width: "90px", textAlign: "right",
              overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
              flexShrink: 0
            }}>{d.word}</span>
            <div style={{ flex: 1, height: "6px", background: "#1a1e26", borderRadius: "3px", overflow: "hidden" }}>
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.5, delay: i * 0.06 + 0.1 }}
                style={{ height: "100%", background: color, borderRadius: "3px" }}
              />
            </div>
            <span style={{ color, width: "48px", flexShrink: 0 }}>
              {d.weight > 0 ? "+" : ""}{d.weight.toFixed(3)}
            </span>
          </motion.div>
        );
      })}
    </div>
  );
};

// ─── Stamp ─────────────────────────────────────────────────
const Stamp = ({ label, isReal }) => (
  <div style={{
    position: "absolute", top: "28px", right: "28px",
    animation: "stamp-in 0.45s cubic-bezier(.22,.68,0,1.5) both",
    transform: "rotate(-15deg)", zIndex: 10,
    padding: "10px 18px",
    border: `3px solid ${isReal ? "rgba(56,161,105,0.7)" : "rgba(229,62,62,0.7)"}`,
    borderRadius: "4px",
    color: isReal ? "rgba(56,161,105,0.85)" : "rgba(229,62,62,0.85)",
    fontFamily: "var(--font-deco)",
    fontSize: "28px",
    letterSpacing: "6px",
    textTransform: "uppercase",
    boxShadow: `0 0 20px ${isReal ? "rgba(56,161,105,0.2)" : "rgba(229,62,62,0.2)"}`,
    background: isReal ? "rgba(56,161,105,0.04)" : "rgba(229,62,62,0.04)",
    userSelect: "none",
    pointerEvents: "none"
  }}>{label}</div>
);

// ─── Typing animation text ─────────────────────────────────
const TypeText = ({ text, delay = 0 }) => {
  const [shown, setShown] = useState("");
  useEffect(() => {
    setShown("");
    let i = 0;
    const t = setTimeout(() => {
      const iv = setInterval(() => {
        setShown(text.slice(0, ++i));
        if (i >= text.length) clearInterval(iv);
      }, 20);
      return () => clearInterval(iv);
    }, delay);
    return () => clearTimeout(t);
  }, [text, delay]);
  return (
    <span style={{ fontFamily: "var(--font-mono)" }}>
      {shown}
      {shown.length < text.length && (
        <span style={{ animation: "blink 0.7s step-end infinite" }}>▌</span>
      )}
    </span>
  );
};

// ─── Main App ───────────────────────────────────────────────
export default function App() {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [scanLines, setScanLines] = useState([]);
  const [statusLog, setStatusLog] = useState([]);
  const logRef = useRef(null);

  const examples = [
    "NASA confirms new planet discovered in Andromeda galaxy.",
    "SHOCKING: Government secretly adding mind-control chemicals in tap water!",
    "Federal Reserve raises interest rates by 0.25 basis points this quarter.",
  ];

  const log = (msg) => setStatusLog(p => [...p.slice(-6), `> ${msg}`]);

  const analyze = async () => {
    if (!text.trim()) { setError("Input field cannot be empty."); return; }
    setError(""); setResult(null); setLoading(true);
    setStatusLog([]);
    log("Initializing neural scan...");
    setTimeout(() => log("Connecting to inference engine..."), 400);
    setTimeout(() => log("Running Bi-LSTM tokenization..."), 900);
    setTimeout(() => log("Executing LIME explainer..."), 1500);

    try {
      const res = await fetch("http://127.0.0.1:8000/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const chartData = (data.explanation || []).map(item => ({
        word: item[0], weight: item[1]
      }));
      log("Analysis complete.");
      setResult({ prediction: data.prediction, confidence: data.confidence, chartData, analysis: data.analysis });
    } catch (e) {
      setError("Connection failed. Ensure backend is running on port 8000.");
      log("ERROR: Backend unreachable.");
    } finally {
      setLoading(false);
    }
  };

  const isReal = result?.prediction === "Real";

  return (
    <>
      <GlobalStyle />
      <NoiseLayer />
      <GridBg />

      <div style={{
        position: "relative", zIndex: 1,
        minHeight: "100vh",
        fontFamily: "var(--font-ui)",
        padding: "32px 24px",
        maxWidth: "1100px",
        margin: "0 auto"
      }}>

        {/* ── HEADER ── */}
        <motion.header
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          style={{ marginBottom: "40px" }}
        >
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", flexWrap: "wrap", gap: "12px" }}>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "6px" }}>
                <ClassBadge label="CLASSIFIED" color="#f5a623" />
                <ClassBadge label="LEVEL 5 CLEARANCE" color="#4a5568" />
              </div>
              <h1 style={{
                fontFamily: "var(--font-deco)",
                fontSize: "clamp(2rem, 5vw, 3.5rem)",
                color: "#e2e8f0",
                letterSpacing: "0.05em",
                lineHeight: 1.1,
                animation: "flicker 8s infinite"
              }}>
                NEWS<span style={{ color: "var(--amber)" }}>SHIELD</span>
              </h1>
              <p style={{
                fontFamily: "var(--font-mono)", fontSize: "11px",
                color: "var(--muted)", letterSpacing: "3px",
                marginTop: "6px", textTransform: "uppercase"
              }}>
                Explainable Intelligence · Threat Assessment System
              </p>
            </div>
            <div style={{
              fontFamily: "var(--font-mono)", fontSize: "10px",
              color: "var(--muted)", textAlign: "right", lineHeight: "1.8"
            }}>
              <div>FILE REF: <Redacted w="60px" /></div>
              <div>AGENT: <Redacted w="70px" /></div>
              <div style={{ color: "var(--amber-dim)" }}>STATUS: OPERATIONAL</div>
            </div>
          </div>
          <div style={{ height: "1px", background: "linear-gradient(90deg, var(--amber) 0%, #2d3748 60%, transparent 100%)", marginTop: "20px" }} />
        </motion.header>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px", alignItems: "start" }}>

          {/* ── INPUT PANEL ── */}
          <motion.div
            initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 }}
          >
            {/* Document box */}
            <div style={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: "4px",
              padding: "24px",
              marginBottom: "16px",
              position: "relative",
              animation: "pulse-border 4s ease-in-out infinite"
            }}>
              {/* Corner accents */}
              {[{ top: 0, left: 0 }, { top: 0, right: 0 }, { bottom: 0, left: 0 }, { bottom: 0, right: 0 }].map((s, i) => (
                <div key={i} style={{
                  position: "absolute", width: "12px", height: "12px",
                  borderTop: (s.top === 0) ? `1px solid var(--amber)` : "none",
                  borderBottom: (s.bottom === 0) ? `1px solid var(--amber)` : "none",
                  borderLeft: (s.left === 0) ? `1px solid var(--amber)` : "none",
                  borderRight: (s.right === 0) ? `1px solid var(--amber)` : "none",
                  ...s
                }} />
              ))}

              <div style={{
                fontFamily: "var(--font-mono)", fontSize: "9px",
                color: "var(--muted)", letterSpacing: "3px",
                textTransform: "uppercase", marginBottom: "16px",
                display: "flex", justifyContent: "space-between"
              }}>
                <span>INTEL INPUT ▸</span>
                <span style={{ color: "var(--amber-dim)" }}>{text.length} chars</span>
              </div>

              <textarea
                value={text}
                onChange={e => setText(e.target.value)}
                onKeyDown={e => e.ctrlKey && e.key === "Enter" && analyze()}
                placeholder="Paste news article or headline here..."
                style={{
                  width: "100%", height: "220px", background: "transparent",
                  border: "none", resize: "none", color: "var(--text)",
                  fontFamily: "var(--font-deco)", fontSize: "14px",
                  lineHeight: "1.7", letterSpacing: "0.02em"
                }}
              />

              <div style={{
                marginTop: "16px", paddingTop: "16px",
                borderTop: "1px solid var(--border)",
                display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px"
              }}>
                <span style={{ fontFamily: "var(--font-mono)", fontSize: "9px", color: "var(--muted)" }}>
                  CTRL+ENTER to scan
                </span>
                <button
                  onClick={analyze}
                  disabled={loading}
                  style={{
                    background: loading ? "transparent" : "var(--amber)",
                    color: loading ? "var(--amber)" : "#0a0c10",
                    border: `1px solid var(--amber)`,
                    padding: "9px 24px",
                    fontFamily: "var(--font-ui)", fontWeight: "700",
                    fontSize: "12px", letterSpacing: "3px",
                    cursor: loading ? "not-allowed" : "pointer",
                    borderRadius: "2px", transition: "all 0.2s",
                    textTransform: "uppercase",
                    minWidth: "140px"
                  }}
                >
                  {loading ? "SCANNING..." : "SCAN ARTICLE"}
                </button>
              </div>
            </div>

            {/* Examples */}
            <div style={{ marginBottom: "16px" }}>
              <div style={{
                fontFamily: "var(--font-mono)", fontSize: "9px",
                color: "var(--muted)", letterSpacing: "3px",
                marginBottom: "8px"
              }}>SAMPLE INTEL ▸</div>
              {examples.map((ex, i) => (
                <button key={i} onClick={() => setText(ex)} style={{
                  display: "block", width: "100%", textAlign: "left",
                  background: "transparent", border: "none",
                  borderLeft: "2px solid var(--border)",
                  padding: "8px 12px", marginBottom: "6px",
                  color: "var(--text-dim)", fontFamily: "var(--font-deco)",
                  fontSize: "12px", cursor: "pointer",
                  transition: "all 0.15s", lineHeight: "1.4"
                }}
                  onMouseEnter={e => { e.target.style.borderLeftColor = "var(--amber)"; e.target.style.color = "var(--text)"; }}
                  onMouseLeave={e => { e.target.style.borderLeftColor = "var(--border)"; e.target.style.color = "var(--text-dim)"; }}
                >
                  {ex}
                </button>
              ))}
            </div>

            {/* Status terminal */}
            <div style={{
              background: "#070a0f",
              border: "1px solid var(--border)",
              borderRadius: "4px",
              padding: "12px 16px",
              fontFamily: "var(--font-mono)",
              fontSize: "10px",
              color: "var(--muted)",
              minHeight: "80px"
            }}>
              <div style={{ color: "var(--amber-dim)", marginBottom: "6px", letterSpacing: "2px" }}>
                SYSTEM LOG ──────
              </div>
              {statusLog.length === 0 && !error && (
                <div>Awaiting input...<span style={{ animation: "blink 1s step-end infinite" }}>█</span></div>
              )}
              {statusLog.map((l, i) => (
                <div key={i} style={{ color: l.includes("ERROR") ? "var(--red)" : "var(--muted)", marginBottom: "2px" }}>{l}</div>
              ))}
              {error && <div style={{ color: "var(--red)" }}>⚠ {error}</div>}
            </div>
          </motion.div>

          {/* ── RESULT PANEL ── */}
          <motion.div
            initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 }}
            style={{ minHeight: "400px" }}
          >
            <AnimatePresence mode="wait">
              {!result && !loading && (
                <motion.div key="empty"
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  style={{
                    height: "100%", minHeight: "400px",
                    border: "1px dashed var(--border)",
                    borderRadius: "4px",
                    display: "flex", flexDirection: "column",
                    alignItems: "center", justifyContent: "center",
                    gap: "16px"
                  }}
                >
                  <div style={{
                    width: "60px", height: "60px",
                    border: "1px solid var(--border)",
                    borderRadius: "50%",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    color: "var(--muted)", fontSize: "24px"
                  }}>◎</div>
                  <div style={{
                    fontFamily: "var(--font-mono)", fontSize: "10px",
                    color: "var(--muted)", letterSpacing: "3px", textAlign: "center"
                  }}>
                    INTELLIGENCE PANEL<br />STANDING BY
                  </div>
                </motion.div>
              )}

              {loading && (
                <motion.div key="loading"
                  exit={{ opacity: 0 }}
                  style={{
                    minHeight: "400px", border: "1px solid var(--border)",
                    borderRadius: "4px", background: "var(--surface)",
                    display: "flex", flexDirection: "column",
                    alignItems: "center", justifyContent: "center", gap: "24px"
                  }}
                >
                  {/* Animated radar */}
                  <div style={{ position: "relative", width: "80px", height: "80px" }}>
                    {[1, 2, 3].map(n => (
                      <motion.div key={n}
                        animate={{ scale: [1, 2], opacity: [0.4, 0] }}
                        transition={{ duration: 1.5, delay: n * 0.4, repeat: Infinity }}
                        style={{
                          position: "absolute", inset: 0,
                          border: "1px solid var(--amber)",
                          borderRadius: "50%"
                        }}
                      />
                    ))}
                    <div style={{
                      position: "absolute", inset: "20px",
                      border: "2px solid var(--amber)",
                      borderRadius: "50%",
                      borderTopColor: "transparent",
                      animation: "spin 0.8s linear infinite"
                    }} />
                    <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
                  </div>
                  <div style={{
                    fontFamily: "var(--font-mono)", fontSize: "10px",
                    color: "var(--amber)", letterSpacing: "4px",
                    textAlign: "center"
                  }}>
                    <TypeText text="ANALYZING CONTENT..." delay={0} />
                  </div>
                </motion.div>
              )}

              {result && (
                <motion.div key="result"
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                >
                  {/* Verdict card */}
                  <div style={{
                    position: "relative",
                    background: isReal ? "rgba(56,161,105,0.04)" : "rgba(229,62,62,0.04)",
                    border: `1px solid ${isReal ? "rgba(56,161,105,0.3)" : "rgba(229,62,62,0.3)"}`,
                    borderRadius: "4px", padding: "28px",
                    marginBottom: "16px", overflow: "hidden"
                  }}>
                    <Stamp label={result.prediction} isReal={isReal} />

                    <div style={{
                      fontFamily: "var(--font-mono)", fontSize: "9px",
                      color: "var(--muted)", letterSpacing: "3px", marginBottom: "12px"
                    }}>ANALYSIS REPORT ▸</div>

                    <div style={{
                      fontFamily: "var(--font-deco)",
                      fontSize: "clamp(3rem,8vw,5rem)",
                      color: isReal ? "var(--green)" : "var(--red)",
                      lineHeight: 1, marginBottom: "16px"
                    }}>
                      {result.prediction}
                    </div>

                    <div style={{ display: "flex", gap: "24px", flexWrap: "wrap" }}>
                      <div>
                        <div style={{ fontFamily: "var(--font-mono)", fontSize: "9px", color: "var(--muted)", letterSpacing: "2px", marginBottom: "4px" }}>CONFIDENCE</div>
                        <div style={{ fontFamily: "var(--font-mono)", fontSize: "24px", color: "var(--amber)", fontWeight: "bold" }}>
                          {result.confidence}
                        </div>
                      </div>
                      {result.analysis && (
                        <>
                          <div>
                            <div style={{ fontFamily: "var(--font-mono)", fontSize: "9px", color: "var(--muted)", letterSpacing: "2px", marginBottom: "4px" }}>ML VERDICT</div>
                            <div style={{ fontFamily: "var(--font-mono)", fontSize: "14px", color: result.analysis.ml_model?.verdict === "Real" ? "var(--green)" : "var(--red)" }}>
                              {result.analysis.ml_model?.verdict || "—"}
                            </div>
                          </div>
                          <div>
                            <div style={{ fontFamily: "var(--font-mono)", fontSize: "9px", color: "var(--muted)", letterSpacing: "2px", marginBottom: "4px" }}>SCAM RISK</div>
                            <div style={{ fontFamily: "var(--font-mono)", fontSize: "14px", color: result.analysis.scam_detector?.risk_level === "LOW" ? "var(--green)" : "var(--red)" }}>
                              {result.analysis.scam_detector?.risk_level || "—"}
                            </div>
                          </div>
                        </>
                      )}
                    </div>

                    {/* Scam rules */}
                    {result.analysis?.scam_detector?.triggered_rules?.length > 0 && (
                      <div style={{ marginTop: "16px", paddingTop: "16px", borderTop: "1px solid var(--border)" }}>
                        <div style={{ fontFamily: "var(--font-mono)", fontSize: "9px", color: "var(--muted)", letterSpacing: "2px", marginBottom: "8px" }}>TRIGGERED RULES</div>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                          {result.analysis.scam_detector.triggered_rules.map((r, i) => (
                            <span key={i} style={{
                              fontFamily: "var(--font-mono)", fontSize: "9px",
                              padding: "3px 8px", background: "rgba(229,62,62,0.08)",
                              border: "1px solid rgba(229,62,62,0.25)", borderRadius: "2px",
                              color: "#fc8181", letterSpacing: "1px"
                            }}>{r}</span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* LIME Chart */}
                  {result.chartData?.length > 0 && (
                    <div style={{
                      background: "var(--surface)",
                      border: "1px solid var(--border)",
                      borderRadius: "4px", padding: "20px"
                    }}>
                      <div style={{
                        fontFamily: "var(--font-mono)", fontSize: "9px",
                        color: "var(--muted)", letterSpacing: "3px", marginBottom: "16px",
                        display: "flex", justifyContent: "space-between"
                      }}>
                        <span>LIME EXPLAINABILITY ▸</span>
                        <span><span style={{ color: "var(--green)" }}>■</span> SUPPORTS  <span style={{ color: "var(--red)", marginLeft: "8px" }}>■</span> OPPOSES</span>
                      </div>
                      <LimeChart data={result.chartData} />
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>

        {/* Footer */}
        <div style={{
          marginTop: "40px", paddingTop: "16px",
          borderTop: "1px solid var(--border)",
          display: "flex", justifyContent: "space-between",
          fontFamily: "var(--font-mono)", fontSize: "9px",
          color: "var(--muted)", letterSpacing: "2px"
        }}>
          <span>NEWSSHIELD · WELFake Bi-LSTM + LIME XAI</span>
          <span><Redacted w="100px" /> · CONFIDENTIAL</span>
        </div>
      </div>
    </>
  );
}