import os
import sqlite3
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path

from flask import Flask, g, jsonify, render_template, request

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_DB_PATH = BASE_DIR / "notes.db"
ALLOWED_COLORS = {"default", "amber", "sage", "sky", "lavender", "rose"}


def utc_now_iso() -> str:
    """Return the current UTC timestamp as an ISO-8601 string."""
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def create_app(test_config: dict | None = None) -> Flask:
    """Create and configure the Quick-Note Flask application."""
    app = Flask(__name__)
    app.config.from_mapping(
        DATABASE=os.environ.get("QUICK_NOTE_DB", str(DEFAULT_DB_PATH)),
    )
    if test_config:
        app.config.update(test_config)

    def get_db() -> sqlite3.Connection:
        if "db" not in g:
            conn = sqlite3.connect(app.config["DATABASE"])
            conn.row_factory = sqlite3.Row
            g.db = conn
        return g.db

    @app.teardown_appcontext
    def close_db(_exc: BaseException | None) -> None:
        db = g.pop("db", None)
        if db is not None:
            db.close()

    def init_db() -> None:
        db_path = Path(app.config["DATABASE"])
        if str(db_path) != ":memory:":
            db_path.parent.mkdir(parents=True, exist_ok=True)
        with closing(sqlite3.connect(app.config["DATABASE"])) as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS notes (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    title TEXT NOT NULL DEFAULT '',
                    content TEXT NOT NULL,
                    color TEXT NOT NULL DEFAULT 'default',
                    pinned INTEGER NOT NULL DEFAULT 0,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """
            )
            conn.commit()

    def serialize_note(row: sqlite3.Row) -> dict:
        return {
            "id": row["id"],
            "title": row["title"],
            "content": row["content"],
            "color": row["color"],
            "pinned": bool(row["pinned"]),
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
        }

    def validate_note_payload(data: dict | None, partial: bool = False) -> tuple[dict | None, str | None]:
        if not isinstance(data, dict):
            return None, "Request body must be a JSON object."

        cleaned: dict = {}

        if "title" in data:
            if not isinstance(data["title"], str):
                return None, "Title must be a string."
            cleaned["title"] = data["title"].strip()[:120]
        elif not partial:
            cleaned["title"] = ""

        if "content" in data:
            if not isinstance(data["content"], str) or not data["content"].strip():
                return None, "Note content cannot be empty."
            cleaned["content"] = data["content"].strip()
        elif not partial:
            return None, "Note content is required."

        if "color" in data:
            color = data["color"]
            if not isinstance(color, str) or color not in ALLOWED_COLORS:
                return None, f"Color must be one of: {', '.join(sorted(ALLOWED_COLORS))}."
            cleaned["color"] = color
        elif not partial:
            cleaned["color"] = "default"

        if "pinned" in data:
            if not isinstance(data["pinned"], bool):
                return None, "Pinned must be a boolean."
            cleaned["pinned"] = 1 if data["pinned"] else 0
        elif not partial:
            cleaned["pinned"] = 0

        if partial and not cleaned:
            return None, "No valid fields provided for update."

        return cleaned, None

    init_db()

    @app.route("/")
    def index():
        return render_template("index.html")

    @app.route("/api/health", methods=["GET"])
    def health():
        return jsonify({"status": "ok"})

    @app.route("/api/notes", methods=["GET"])
    def list_notes():
        db = get_db()
        query = request.args.get("q", "").strip()
        pinned_only = request.args.get("pinned", "").lower() in {"1", "true", "yes"}

        sql = "SELECT id, title, content, color, pinned, created_at, updated_at FROM notes"
        conditions = []
        params: list = []

        if pinned_only:
            conditions.append("pinned = 1")
        if query:
            conditions.append("(title LIKE ? OR content LIKE ?)")
            like_pattern = f"%{query}%"
            params.extend([like_pattern, like_pattern])

        if conditions:
            sql += " WHERE " + " AND ".join(conditions)
        sql += " ORDER BY pinned DESC, updated_at DESC, id DESC"

        rows = db.execute(sql, params).fetchall()
        return jsonify({"notes": [serialize_note(row) for row in rows]})

    @app.route("/api/notes", methods=["POST"])
    def create_note():
        data = request.get_json(silent=True)
        cleaned, err = validate_note_payload(data, partial=False)
        if err:
            return jsonify({"error": err}), 400

        now = utc_now_iso()
        db = get_db()
        cursor = db.execute(
            """
            INSERT INTO notes (title, content, color, pinned, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                cleaned["title"],
                cleaned["content"],
                cleaned["color"],
                cleaned["pinned"],
                now,
                now,
            ),
        )
        db.commit()

        row = db.execute(
            "SELECT id, title, content, color, pinned, created_at, updated_at FROM notes WHERE id = ?",
            (cursor.lastrowid,),
        ).fetchone()
        return jsonify({"note": serialize_note(row)}), 201

    @app.route("/api/notes/<int:note_id>", methods=["GET"])
    def get_note(note_id: int):
        db = get_db()
        row = db.execute(
            "SELECT id, title, content, color, pinned, created_at, updated_at FROM notes WHERE id = ?",
            (note_id,),
        ).fetchone()
        if row is None:
            return jsonify({"error": "Note not found."}), 404
        return jsonify({"note": serialize_note(row)})

    @app.route("/api/notes/<int:note_id>", methods=["PUT"])
    def update_note(note_id: int):
        db = get_db()
        existing = db.execute("SELECT id FROM notes WHERE id = ?", (note_id,)).fetchone()
        if existing is None:
            return jsonify({"error": "Note not found."}), 404

        data = request.get_json(silent=True)
        cleaned, err = validate_note_payload(data, partial=True)
        if err:
            return jsonify({"error": err}), 400

        cleaned["updated_at"] = utc_now_iso()
        assignments = ", ".join(f"{field} = ?" for field in cleaned)
        params = list(cleaned.values()) + [note_id]
        db.execute(f"UPDATE notes SET {assignments} WHERE id = ?", params)
        db.commit()

        row = db.execute(
            "SELECT id, title, content, color, pinned, created_at, updated_at FROM notes WHERE id = ?",
            (note_id,),
        ).fetchone()
        return jsonify({"note": serialize_note(row)})

    @app.route("/api/notes/<int:note_id>", methods=["DELETE"])
    def delete_note(note_id: int):
        db = get_db()
        cursor = db.execute("DELETE FROM notes WHERE id = ?", (note_id,))
        db.commit()
        if cursor.rowcount == 0:
            return jsonify({"error": "Note not found."}), 404
        return jsonify({"deleted_id": note_id})

    return app


app = create_app()

if __name__ == "__main__":
    app.run(debug=True, host="127.0.0.1", port=5000)
