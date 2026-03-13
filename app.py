from flask import Flask, jsonify, request
from flask_cors import CORS
from puzzle_extractor import fetch_games, extract_puzzles

app = Flask(__name__)
CORS(app)  # Allow React frontend to call this server


@app.route("/api/puzzles/<username>", methods=["GET"])
def get_puzzles(username):
    """
    Fetch chess games for a Chess.com user and extract puzzles.
    Optional query param: ?limit=10 (default 5 puzzles)
    """
    limit = int(request.args.get("limit", 5))

    try:
        print(f"Fetching games for: {username}")
        pgn_games = fetch_games(username)

        if not pgn_games:
            return jsonify({"error": f"No games found for user '{username}'"}), 404

        print(f"Found {len(pgn_games)} games. Extracting puzzles...")
        puzzles = extract_puzzles(pgn_games, max_puzzles=limit)

        if not puzzles:
            return jsonify({"error": "No tactical puzzles found in recent games"}), 404

        return jsonify({
            "username": username,
            "total_games_analyzed": len(pgn_games),
            "puzzles_found": len(puzzles),
            "puzzles": puzzles
        })

    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({"status": "ok", "message": "Chess Puzzle API is running"})


if __name__ == "__main__":
    app.run(debug=True, port=5000)
