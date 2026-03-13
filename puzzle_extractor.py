import chess
import chess.pgn
import chess.engine
import requests
import io
import os
from datetime import datetime

# ─── CONFIG ───────────────────────────────────────────────────────────────────
# How big an evaluation swing counts as a "puzzle moment"
# e.g. 200 centipawns = 2 pawns worth of swing — a significant tactical shift
EVAL_SWING_THRESHOLD = 200

# Path to your Stockfish binary. Update this if yours is in a different location.
STOCKFISH_PATH = os.environ.get("STOCKFISH_PATH", r"C:\Users\Admin\Desktop\stockfish\stockfish-windows-x86-64-avx2\stockfish.exe")

# How long Stockfish thinks per position (in seconds)
STOCKFISH_TIME_LIMIT = 0.1

# How many months back to look for games
MONTHS_TO_FETCH = 3
# ──────────────────────────────────────────────────────────────────────────────


def fetch_games(username: str) -> list[str]:
    """
    Fetch recent PGN games from Chess.com's public API.
    Returns a list of PGN strings.

    Think of this like grabbing your last few months of game recordings
    from a video archive — each one is a full replay of a match.
    """
    games = []
    now = datetime.now()

    for i in range(MONTHS_TO_FETCH):
        month = now.month - i
        year = now.year
        if month <= 0:
            month += 12
            year -= 1

        url = f"https://api.chess.com/pub/player/{username}/games/{year}/{month:02d}"
        headers = {"User-Agent": "ChessPuzzleMaker/1.0"}

        try:
            response = requests.get(url, headers=headers, timeout=10)
            if response.status_code != 200:
                continue

            data = response.json()
            for game in data.get("games", []):
                pgn = game.get("pgn")
                if pgn:
                    games.append(pgn)

        except requests.RequestException as e:
            print(f"Warning: Could not fetch games for {year}/{month:02d}: {e}")
            continue

    return games


def evaluate_position(engine, board: chess.Board) -> int | None:
    """
    Ask Stockfish to evaluate a board position.
    Returns centipawns from white's perspective, or None if it's a checkmate score.

    Think of centipawns like a score meter — 0 is perfectly even,
    +300 means white is winning by about 3 pawns, -500 means black is dominating.
    """
    try:
        result = engine.analyse(
            board,
            chess.engine.Limit(time=STOCKFISH_TIME_LIMIT)
        )
        score = result["score"].white()

        if score.is_mate():
            # Assign a large value so mate swings are always detected
            mate_in = score.mate()
            return 10000 if mate_in > 0 else -10000

        return score.score()

    except Exception:
        return None


def extract_puzzles(pgn_games: list[str], max_puzzles: int = 5) -> list[dict]:
    """
    Walk through each game move by move.
    Flag positions where Stockfish sees a big evaluation swing —
    these are your puzzle moments.

    Analogy: imagine watching a tug-of-war. Most of the time it's steady.
    A puzzle is the moment one team suddenly lurches forward — there was
    a critical move that changed everything.
    """
    puzzles = []

    try:
        engine = chess.engine.SimpleEngine.popen_uci(STOCKFISH_PATH)
    except FileNotFoundError:
        raise RuntimeError(
            f"Stockfish not found at '{STOCKFISH_PATH}'. "
            "Install it with: sudo apt install stockfish  (Linux) "
            "or: brew install stockfish  (Mac)"
        )

    try:
        for pgn_string in pgn_games:
            if len(puzzles) >= max_puzzles:
                break

            try:
                game = chess.pgn.read_game(io.StringIO(pgn_string))
                if game is None:
                    continue

                board = game.board()
                moves = list(game.mainline_moves())
                prev_eval = None

                for i, move in enumerate(moves):
                    # Skip the opening — tactics usually happen mid/late game
                    if i < 10:
                        board.push(move)
                        prev_eval = None
                        continue

                    current_eval = evaluate_position(engine, board)

                    if current_eval is not None and prev_eval is not None:
                        swing = abs(current_eval - prev_eval)

                        if swing >= EVAL_SWING_THRESHOLD:
                            # This is a puzzle moment!
                            # We back up one move so the user faces the critical decision
                            puzzle_board = board.copy()

                            # Find the best move at this position
                            best_move_result = engine.play(
                                puzzle_board,
                                chess.engine.Limit(time=0.5)
                            )
                            best_move = best_move_result.move

                            puzzle = {
                                "fen": puzzle_board.fen(),
                                "solution": best_move.uci(),       # e.g. "e2e4"
                                "solution_san": puzzle_board.san(best_move),  # e.g. "Nxf7"
                                "turn": "white" if puzzle_board.turn == chess.WHITE else "black",
                                "eval_before": prev_eval,
                                "eval_after": current_eval,
                                "swing": swing,
                                "move_number": board.fullmove_number,
                                "game_info": {
                                    "white": game.headers.get("White", "Unknown"),
                                    "black": game.headers.get("Black", "Unknown"),
                                    "date": game.headers.get("Date", "Unknown"),
                                    "result": game.headers.get("Result", "Unknown"),
                                }
                            }
                            puzzles.append(puzzle)
                            break  # One puzzle per game is enough

                    board.push(move)
                    prev_eval = current_eval

            except Exception as e:
                print(f"Warning: Skipped a game due to error: {e}")
                continue

    finally:
        engine.quit()

    # Sort by biggest swing first — hardest/most dramatic puzzles at the top
    puzzles.sort(key=lambda p: p["swing"], reverse=True)
    return puzzles
