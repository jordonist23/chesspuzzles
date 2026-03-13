# ♟️ Chess Puzzle Maker

Turn your real Chess.com games into playable tactical puzzles — automatically.

---

## How It Works

Think of this like a **highlight reel machine for chess**. Instead of watching a full 40-move game, it finds the single moment where one brilliant (or blundered) move changed everything — and turns that into a puzzle for you to solve.

```
Your Chess.com Games
        ↓
  Chess.com API        ← fetches your PGN game files
        ↓
  python-chess         ← replays each game move by move
        ↓
   Stockfish Engine    ← evaluates every position like a grandmaster
        ↓
 Puzzle Extracted! 🎯  ← flags positions with a big evaluation swing
        ↓
  Flask API            ← serves puzzles to your React frontend
```

### What's an "evaluation swing"?

Stockfish scores every chess position in **centipawns** (1 pawn = 100 centipawns). When the score suddenly jumps — say from +50 (even game) to +300 (white is winning) — that means a critical move just happened. That's your puzzle moment.

It's like a heart rate monitor: most of the game is a steady pulse, and a puzzle is a sudden spike.

---

## Prerequisites

| Tool | Install |
|------|---------|
| Python 3.11+ | [python.org](https://python.org) |
| Stockfish | `sudo apt install stockfish` (Linux) or `brew install stockfish` (Mac) |
| Git | [git-scm.com](https://git-scm.com) |

---

## Setup

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/chesspuzzles.git
cd chesspuzzles
```

### 2. Create a virtual environment

```bash
python -m venv venv
source venv/bin/activate        # Mac/Linux
venv\Scripts\activate           # Windows
```

### 3. Install dependencies

```bash
pip install -r requirements.txt
```

### 4. Configure Stockfish path

```bash
cp .env.example .env
```

Edit `.env` and set `STOCKFISH_PATH` to wherever Stockfish is installed on your machine.

To find it:
```bash
which stockfish       # Mac/Linux
where stockfish       # Windows
```

### 5. Start the server

```bash
python app.py
```

You should see:
```
 * Running on http://127.0.0.1:5000
```

---

## API Reference

### `GET /api/health`
Check the server is running.

```bash
curl http://localhost:5000/api/health
```

```json
{ "status": "ok", "message": "Chess Puzzle API is running" }
```

---

### `GET /api/puzzles/:username`

Fetch puzzles generated from a Chess.com user's recent games.

**Parameters**

| Param | Type | Description |
|-------|------|-------------|
| `username` | path | Chess.com username |
| `limit` | query (optional) | Number of puzzles to return (default: 5) |

**Example**

```bash
curl http://localhost:5000/api/puzzles/hikaru?limit=3
```

**Response**

```json
{
  "username": "hikaru",
  "total_games_analyzed": 42,
  "puzzles_found": 3,
  "puzzles": [
    {
      "fen": "r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4",
      "solution": "f3g5",
      "solution_san": "Ng5",
      "turn": "white",
      "eval_before": 20,
      "eval_after": 320,
      "swing": 300,
      "move_number": 12,
      "game_info": {
        "white": "hikaru",
        "black": "magnuscarlsen",
        "date": "2024.11.01",
        "result": "1-0"
      }
    }
  ]
}
```

**Key fields explained:**

- `fen` — The board position encoded as a string (used by chessboard libraries to render the position)
- `solution` — The best move in UCI format (e.g. `"f3g5"` = piece on f3 moves to g5)
- `solution_san` — The same move in human-readable notation (e.g. `"Ng5"`)
- `turn` — Whose turn it is to move (`"white"` or `"black"`)
- `swing` — How dramatic the position is in centipawns (higher = more critical)

---

## Connecting to a React Frontend

Install the chessboard library in your React project:

```bash
npm install react-chessboard chess.js
```

Then fetch puzzles from your backend:

```jsx
import { Chessboard } from "react-chessboard";
import { useState, useEffect } from "react";

export default function PuzzleBoard({ username }) {
  const [puzzle, setPuzzle] = useState(null);

  useEffect(() => {
    fetch(`http://localhost:5000/api/puzzles/${username}?limit=1`)
      .then(res => res.json())
      .then(data => setPuzzle(data.puzzles[0]));
  }, [username]);

  if (!puzzle) return <p>Loading puzzle...</p>;

  return (
    <div>
      <p>Find the best move for {puzzle.turn}!</p>
      <Chessboard position={puzzle.fen} boardWidth={400} />
      <p>Hint: Look for <strong>{puzzle.solution_san}</strong></p>
    </div>
  );
}
```

---

## Project Structure

```
chesspuzzles/
├── app.py               # Flask server — defines the API routes
├── puzzle_extractor.py  # Core logic — fetches games & finds puzzles
├── requirements.txt     # Python dependencies
├── .env.example         # Environment variable template
├── .gitignore
└── README.md
```

---

## Troubleshooting

**`Stockfish not found` error**
→ Make sure Stockfish is installed and your `STOCKFISH_PATH` in `.env` is correct. Run `which stockfish` to find the path.

**`No games found` for a username**
→ Check the username is spelled exactly as it appears on Chess.com. The API is case-sensitive.

**Puzzles seem too easy or too hard**
→ Adjust the `EVAL_SWING_THRESHOLD` in `puzzle_extractor.py`. Higher = only the most dramatic moments. Lower = more puzzles but subtler.

---

## License

MIT — use it, fork it, improve it.
