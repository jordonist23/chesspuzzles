import { useState, useCallback, useEffect } from "react";
import { Chessboard } from "react-chessboard";
import { Chess } from "chess.js";

const API_BASE = "http://localhost:5000";

// ─── Tiny icon components ────────────────────────────────────────────────────
const KnightIcon = () => (
  <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
    <path d="M8 24h12M10 24V20c-3-1-5-4-4-8 1-3 3-5 5-6l1-3h4l-1 4c2 1 4 3 4 6 0 4-3 7-6 7H10z"
      stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    <circle cx="15" cy="9" r="1.5" fill="currentColor"/>
  </svg>
);

const ChevronRight = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
    <path d="M6 4l4 4-4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

const RefreshIcon = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
    <path d="M12 7A5 5 0 1 1 7 2c1.5 0 2.8.6 3.8 1.5L13 1.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M11 1.5h2v2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

const EyeIcon = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
    <path d="M1 7s2.5-4.5 6-4.5S13 7 13 7s-2.5 4.5-6 4.5S1 7 1 7z" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round"/>
    <circle cx="7" cy="7" r="1.8" stroke="currentColor" strokeWidth="1.3"/>
  </svg>
);

// ─── Difficulty badge ────────────────────────────────────────────────────────
function DifficultyBadge({ swing }) {
  const level = swing > 600 ? "BRUTAL" : swing > 400 ? "HARD" : swing > 250 ? "MEDIUM" : "EASY";
  const color = swing > 600 ? "#ef4444" : swing > 400 ? "#f97316" : swing > 250 ? "#eab308" : "#22c55e";
  return (
    <span style={{
      fontSize: "10px", fontFamily: "'DM Mono', monospace", letterSpacing: "0.12em",
      color, border: `1px solid ${color}40`, padding: "3px 8px", borderRadius: "2px"
    }}>{level}</span>
  );
}

// ─── Stat pill ───────────────────────────────────────────────────────────────
function StatPill({ label, value }) {
  return (
    <div style={{
      display: "flex", flexDirection: "column", alignItems: "center",
      padding: "10px 18px", border: "1px solid rgba(255,255,255,0.08)",
      borderRadius: "4px", minWidth: "80px"
    }}>
      <span style={{ fontSize: "20px", fontWeight: 700, color: "#f5e6c8", fontFamily: "'DM Mono', monospace" }}>{value}</span>
      <span style={{ fontSize: "10px", color: "rgba(255,255,255,0.35)", letterSpacing: "0.1em", marginTop: "2px" }}>{label}</span>
    </div>
  );
}

// ─── Move feedback overlay ───────────────────────────────────────────────────
function MoveFeedback({ status }) {
  if (!status) return null;
  const isCorrect = status === "correct";
  return (
    <div style={{
      position: "absolute", inset: 0, display: "flex", alignItems: "center",
      justifyContent: "center", zIndex: 10, pointerEvents: "none",
      background: isCorrect ? "rgba(34,197,94,0.12)" : "rgba(239,68,68,0.12)",
      borderRadius: "4px", border: `2px solid ${isCorrect ? "#22c55e" : "#ef4444"}40`
    }}>
      <span style={{
        fontFamily: "'DM Mono', monospace", fontSize: "28px", fontWeight: 700,
        color: isCorrect ? "#22c55e" : "#ef4444",
        textShadow: `0 0 30px ${isCorrect ? "#22c55e" : "#ef4444"}`,
        letterSpacing: "0.15em"
      }}>
        {isCorrect ? "✓ CORRECT" : "✗ WRONG"}
      </span>
    </div>
  );
}

// ─── Main App ────────────────────────────────────────────────────────────────
export default function App() {
  const [username, setUsername]       = useState("");
  const [inputVal, setInputVal]       = useState("");
  const [puzzles, setPuzzles]         = useState([]);
  const [currentIdx, setCurrentIdx]   = useState(0);
  const [game, setGame]               = useState(null);
  const [moveStatus, setMoveStatus]   = useState(null); // "correct" | "wrong" | null
  const [showSolution, setShowSolution] = useState(false);
  const [loading, setLoading]         = useState(false);
  const [error, setError]             = useState("");
  const [stats, setStats]             = useState({ solved: 0, attempted: 0, streak: 0 });

  const currentPuzzle = puzzles[currentIdx] || null;

  // Load puzzle into chess.js when it changes
  useEffect(() => {
    if (!currentPuzzle) return;
    const g = new Chess(currentPuzzle.fen);
    setGame(g);
    setMoveStatus(null);
    setShowSolution(false);
  }, [currentPuzzle]);

  async function fetchPuzzles(user) {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/puzzles/${user}?limit=8`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch puzzles");
      setPuzzles(data.puzzles);
      setCurrentIdx(0);
      setStats({ solved: 0, attempted: 0, streak: 0 });
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!inputVal.trim()) return;
    setUsername(inputVal.trim());
    fetchPuzzles(inputVal.trim());
  }

  const onDrop = useCallback((sourceSquare, targetSquare) => {
    if (!game || !currentPuzzle || moveStatus) return false;

    const attemptedMove = `${sourceSquare}${targetSquare}`;
    const solution = currentPuzzle.solution;

    // Try to make the move on a copy first
    const gameCopy = new Chess(game.fen());
    let move;
    try {
      move = gameCopy.move({ from: sourceSquare, to: targetSquare, promotion: "q" });
    } catch {
      return false;
    }
    if (!move) return false;

    const isCorrect = attemptedMove === solution || attemptedMove === solution.slice(0, 4);

    setGame(gameCopy);
    setStats(s => ({
      ...s,
      attempted: s.attempted + 1,
      solved: isCorrect ? s.solved + 1 : s.solved,
      streak: isCorrect ? s.streak + 1 : 0
    }));

    setMoveStatus(isCorrect ? "correct" : "wrong");

    if (isCorrect) {
      setTimeout(() => nextPuzzle(), 1600);
    } else {
      setTimeout(() => {
        // Reset to original FEN
        setGame(new Chess(currentPuzzle.fen));
        setMoveStatus(null);
      }, 1200);
    }

    return true;
  }, [game, currentPuzzle, moveStatus]);

  function nextPuzzle() {
    setCurrentIdx(i => Math.min(i + 1, puzzles.length - 1));
  }

  function prevPuzzle() {
    setCurrentIdx(i => Math.max(i - 1, 0));
  }

  const boardOrientation = currentPuzzle?.turn === "white" ? "white" : "black";

  // ── Render: landing ─────────────────────────────────────────────────────
  if (!username || error) {
    return (
      <div style={{
        minHeight: "100vh", background: "#0d0d0d", display: "flex",
        flexDirection: "column", alignItems: "center", justifyContent: "center",
        fontFamily: "'DM Sans', sans-serif", padding: "2rem"
      }}>
        {/* Decorative chessboard grid */}
        <div style={{
          position: "fixed", inset: 0, opacity: 0.03, zIndex: 0,
          backgroundImage: "repeating-conic-gradient(#fff 0% 25%, transparent 0% 50%)",
          backgroundSize: "60px 60px"
        }} />

        <div style={{ position: "relative", zIndex: 1, maxWidth: "420px", width: "100%", textAlign: "center" }}>
          <div style={{ color: "#f5e6c8", marginBottom: "8px", opacity: 0.6 }}>
            <KnightIcon />
          </div>

          <h1 style={{
            fontFamily: "'Playfair Display', serif", fontSize: "clamp(2rem, 6vw, 3.2rem)",
            color: "#f5e6c8", fontWeight: 700, margin: "0 0 6px", letterSpacing: "-0.02em",
            lineHeight: 1.1
          }}>
            Chess Puzzles
          </h1>
          <p style={{ color: "rgba(245,230,200,0.4)", fontSize: "13px", marginBottom: "40px", letterSpacing: "0.08em" }}>
            TACTICAL MOMENTS FROM YOUR GAMES
          </p>

          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            <div style={{ position: "relative" }}>
              <input
                type="text"
                value={inputVal}
                onChange={e => setInputVal(e.target.value)}
                placeholder="chess.com username"
                style={{
                  width: "100%", padding: "14px 16px", fontSize: "15px",
                  background: "rgba(255,255,255,0.04)", border: "1px solid rgba(245,230,200,0.15)",
                  borderRadius: "4px", color: "#f5e6c8", outline: "none",
                  fontFamily: "'DM Mono', monospace", letterSpacing: "0.05em",
                  boxSizing: "border-box", transition: "border-color 0.2s"
                }}
                onFocus={e => e.target.style.borderColor = "rgba(245,230,200,0.4)"}
                onBlur={e => e.target.style.borderColor = "rgba(245,230,200,0.15)"}
              />
            </div>

            {error && (
              <p style={{ color: "#ef4444", fontSize: "13px", margin: 0, fontFamily: "'DM Mono', monospace" }}>
                ✗ {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || !inputVal.trim()}
              style={{
                padding: "14px", fontSize: "13px", letterSpacing: "0.12em",
                background: loading ? "rgba(245,230,200,0.06)" : "rgba(245,230,200,0.1)",
                border: "1px solid rgba(245,230,200,0.25)", borderRadius: "4px",
                color: "#f5e6c8", cursor: loading ? "wait" : "pointer",
                fontFamily: "'DM Mono', monospace", fontWeight: 500, transition: "all 0.2s"
              }}
              onMouseEnter={e => { if (!loading) e.target.style.background = "rgba(245,230,200,0.18)" }}
              onMouseLeave={e => { e.target.style.background = loading ? "rgba(245,230,200,0.06)" : "rgba(245,230,200,0.1)" }}
            >
              {loading ? "ANALYSING GAMES..." : "GENERATE PUZZLES →"}
            </button>
          </form>

          <p style={{ marginTop: "32px", fontSize: "11px", color: "rgba(245,230,200,0.2)", letterSpacing: "0.08em" }}>
            POWERED BY STOCKFISH ENGINE
          </p>
        </div>
      </div>
    );
  }

  // ── Render: loading ──────────────────────────────────────────────────────
  if (loading) {
    return (
      <div style={{
        minHeight: "100vh", background: "#0d0d0d", display: "flex",
        alignItems: "center", justifyContent: "center", fontFamily: "'DM Mono', monospace"
      }}>
        <div style={{ textAlign: "center" }}>
          <div style={{
            width: "40px", height: "40px", border: "2px solid rgba(245,230,200,0.1)",
            borderTop: "2px solid rgba(245,230,200,0.6)", borderRadius: "50%",
            animation: "spin 0.8s linear infinite", margin: "0 auto 20px"
          }} />
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          <p style={{ color: "rgba(245,230,200,0.4)", fontSize: "12px", letterSpacing: "0.15em" }}>
            ANALYSING YOUR GAMES
          </p>
        </div>
      </div>
    );
  }

  // ── Render: puzzle view ──────────────────────────────────────────────────
  return (
    <div style={{
      minHeight: "100vh", background: "#0d0d0d", fontFamily: "'DM Sans', sans-serif",
      color: "#f5e6c8"
    }}>
      {/* Chessboard background grid */}
      <div style={{
        position: "fixed", inset: 0, opacity: 0.025, zIndex: 0,
        backgroundImage: "repeating-conic-gradient(#fff 0% 25%, transparent 0% 50%)",
        backgroundSize: "60px 60px"
      }} />

      <div style={{
        position: "relative", zIndex: 1, maxWidth: "1000px", margin: "0 auto",
        padding: "clamp(1rem, 3vw, 2.5rem)"
      }}>

        {/* ── Header ── */}
        <header style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          marginBottom: "2rem", paddingBottom: "1rem",
          borderBottom: "1px solid rgba(255,255,255,0.06)"
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <span style={{ opacity: 0.5 }}><KnightIcon /></span>
            <div>
              <h1 style={{
                fontFamily: "'Playfair Display', serif", fontSize: "1.4rem",
                margin: 0, fontWeight: 700, letterSpacing: "-0.01em"
              }}>Chess Puzzles</h1>
              <p style={{ margin: 0, fontSize: "11px", color: "rgba(245,230,200,0.35)", letterSpacing: "0.1em" }}>
                {username.toUpperCase()}
              </p>
            </div>
          </div>

          <div style={{ display: "flex", gap: "8px" }}>
            <StatPill label="SOLVED" value={stats.solved} />
            <StatPill label="STREAK" value={stats.streak} />
          </div>
        </header>

        {/* ── Main layout ── */}
        <div style={{
          display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 340px)",
          gap: "2rem", alignItems: "start"
        }}>

          {/* ── Board panel ── */}
          <div>
            {currentPuzzle && (
              <>
                {/* Puzzle meta */}
                <div style={{
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  marginBottom: "12px"
                }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <span style={{
                      fontFamily: "'DM Mono', monospace", fontSize: "11px",
                      color: "rgba(245,230,200,0.3)", letterSpacing: "0.1em"
                    }}>
                      PUZZLE {currentIdx + 1}/{puzzles.length}
                    </span>
                    <DifficultyBadge swing={currentPuzzle.swing} />
                  </div>
                  <span style={{
                    fontSize: "12px", color: "rgba(245,230,200,0.4)",
                    fontFamily: "'DM Mono', monospace"
                  }}>
                    {currentPuzzle.turn === "white" ? "● WHITE" : "○ BLACK"} TO MOVE
                  </span>
                </div>

                {/* Chessboard */}
                <div style={{ position: "relative", borderRadius: "4px", overflow: "hidden" }}>
                  <Chessboard
                    position={game?.fen()}
                    onPieceDrop={onDrop}
                    boardOrientation={boardOrientation}
                    customBoardStyle={{ borderRadius: "4px" }}
                    customDarkSquareStyle={{ backgroundColor: "#4a3728" }}
                    customLightSquareStyle={{ backgroundColor: "#c8a97a" }}
                    customDropSquareStyle={{ boxShadow: "inset 0 0 1px 4px rgba(245,230,200,0.5)" }}
                    animationDuration={150}
                  />
                  <MoveFeedback status={moveStatus} />
                </div>
              </>
            )}
          </div>

          {/* ── Info panel ── */}
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>

            {currentPuzzle && (
              <>
                {/* Game info */}
                <div style={{
                  padding: "16px", border: "1px solid rgba(255,255,255,0.07)",
                  borderRadius: "4px", background: "rgba(255,255,255,0.02)"
                }}>
                  <p style={{ margin: "0 0 10px", fontSize: "10px", letterSpacing: "0.12em", color: "rgba(245,230,200,0.3)" }}>
                    SOURCE GAME
                  </p>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px" }}>
                      <span style={{ color: "rgba(245,230,200,0.5)" }}>White</span>
                      <span style={{ fontFamily: "'DM Mono', monospace", fontSize: "12px" }}>
                        {currentPuzzle.game_info.white}
                      </span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px" }}>
                      <span style={{ color: "rgba(245,230,200,0.5)" }}>Black</span>
                      <span style={{ fontFamily: "'DM Mono', monospace", fontSize: "12px" }}>
                        {currentPuzzle.game_info.black}
                      </span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px" }}>
                      <span style={{ color: "rgba(245,230,200,0.5)" }}>Move</span>
                      <span style={{ fontFamily: "'DM Mono', monospace", fontSize: "12px" }}>
                        #{currentPuzzle.move_number}
                      </span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px" }}>
                      <span style={{ color: "rgba(245,230,200,0.5)" }}>Eval swing</span>
                      <span style={{ fontFamily: "'DM Mono', monospace", fontSize: "12px" }}>
                        +{currentPuzzle.swing}cp
                      </span>
                    </div>
                  </div>
                </div>

                {/* Instruction */}
                <div style={{
                  padding: "16px", background: "rgba(245,230,200,0.04)",
                  border: "1px solid rgba(245,230,200,0.1)", borderRadius: "4px"
                }}>
                  <p style={{ margin: 0, fontSize: "13px", lineHeight: 1.6, color: "rgba(245,230,200,0.7)" }}>
                    Find the best move for <strong style={{ color: "#f5e6c8" }}>{currentPuzzle.turn}</strong>.
                    Drag a piece to make your move.
                  </p>
                </div>

                {/* Solution reveal */}
                {showSolution && (
                  <div style={{
                    padding: "14px 16px", background: "rgba(234,179,8,0.08)",
                    border: "1px solid rgba(234,179,8,0.2)", borderRadius: "4px"
                  }}>
                    <p style={{ margin: "0 0 4px", fontSize: "10px", letterSpacing: "0.12em", color: "rgba(234,179,8,0.5)" }}>
                      SOLUTION
                    </p>
                    <p style={{ margin: 0, fontFamily: "'DM Mono', monospace", fontSize: "20px", color: "#eab308" }}>
                      {currentPuzzle.solution_san}
                    </p>
                  </div>
                )}

                {/* Action buttons */}
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  <button
                    onClick={() => setShowSolution(s => !s)}
                    style={{
                      display: "flex", alignItems: "center", justifyContent: "center", gap: "6px",
                      padding: "11px", fontSize: "12px", letterSpacing: "0.1em",
                      background: "transparent", border: "1px solid rgba(255,255,255,0.1)",
                      borderRadius: "4px", color: "rgba(245,230,200,0.5)", cursor: "pointer",
                      fontFamily: "'DM Mono', monospace", transition: "all 0.2s"
                    }}
                    onMouseEnter={e => { e.currentTarget.style.borderColor = "rgba(255,255,255,0.25)"; e.currentTarget.style.color = "rgba(245,230,200,0.8)" }}
                    onMouseLeave={e => { e.currentTarget.style.borderColor = "rgba(255,255,255,0.1)"; e.currentTarget.style.color = "rgba(245,230,200,0.5)" }}
                  >
                    <EyeIcon /> {showSolution ? "HIDE" : "REVEAL"} SOLUTION
                  </button>

                  <div style={{ display: "flex", gap: "8px" }}>
                    <button
                      onClick={prevPuzzle}
                      disabled={currentIdx === 0}
                      style={{
                        flex: 1, padding: "11px", fontSize: "12px", letterSpacing: "0.1em",
                        background: "transparent", border: "1px solid rgba(255,255,255,0.1)",
                        borderRadius: "4px", color: currentIdx === 0 ? "rgba(245,230,200,0.15)" : "rgba(245,230,200,0.5)",
                        cursor: currentIdx === 0 ? "not-allowed" : "pointer",
                        fontFamily: "'DM Mono', monospace"
                      }}
                    >← PREV</button>
                    <button
                      onClick={nextPuzzle}
                      disabled={currentIdx === puzzles.length - 1}
                      style={{
                        flex: 1, padding: "11px", fontSize: "12px", letterSpacing: "0.1em",
                        background: "rgba(245,230,200,0.06)", border: "1px solid rgba(245,230,200,0.2)",
                        borderRadius: "4px", color: currentIdx === puzzles.length - 1 ? "rgba(245,230,200,0.15)" : "#f5e6c8",
                        cursor: currentIdx === puzzles.length - 1 ? "not-allowed" : "pointer",
                        fontFamily: "'DM Mono', monospace", display: "flex", alignItems: "center", justifyContent: "center", gap: "4px"
                      }}
                    >NEXT <ChevronRight /></button>
                  </div>

                  <button
                    onClick={() => { setUsername(""); setInputVal(username); setPuzzles([]); }}
                    style={{
                      display: "flex", alignItems: "center", justifyContent: "center", gap: "6px",
                      padding: "11px", fontSize: "11px", letterSpacing: "0.1em",
                      background: "transparent", border: "1px solid rgba(255,255,255,0.06)",
                      borderRadius: "4px", color: "rgba(245,230,200,0.25)", cursor: "pointer",
                      fontFamily: "'DM Mono', monospace"
                    }}
                  >
                    <RefreshIcon /> NEW SET
                  </button>
                </div>

                {/* Progress bar */}
                <div>
                  <div style={{
                    height: "2px", background: "rgba(255,255,255,0.06)", borderRadius: "1px", overflow: "hidden"
                  }}>
                    <div style={{
                      height: "100%", width: `${((currentIdx + 1) / puzzles.length) * 100}%`,
                      background: "rgba(245,230,200,0.4)", transition: "width 0.4s ease",
                      borderRadius: "1px"
                    }} />
                  </div>
                  <p style={{ fontSize: "10px", color: "rgba(245,230,200,0.2)", marginTop: "6px", fontFamily: "'DM Mono', monospace" }}>
                    {currentIdx + 1} / {puzzles.length} PUZZLES
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
