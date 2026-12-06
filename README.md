# Quick-Note

A complete, responsive single-page Quick-Note application built with HTML, CSS, JavaScript (Fetch API), Python Flask, and SQLite.

## Features
- **Create & Save Notes:** Write notes with an optional title, auto-resizing text area, colour tag, pin toggle, word/character count, and `Ctrl+Enter` (`Cmd+Enter`) shortcut.
- **Persistent SQLite Storage:** Notes are automatically stored in a local SQLite database (`notes.db`) and preserved across browser refreshes and server restarts.
- **View & Edit:** Click any note card (or its edit button) to view the full note and edit title, content, colour, or pin status in a modal.
- **Delete Notes:** Delete from any note card (with inline confirmation) or from the edit modal.
- **Search & Filter:** Real-time search across note titles and content, plus `All Notes` and `Pinned` filter tabs showing live counts.
- **Pin / Unpin:** Pin important notes to keep them prioritized at the top.
- **Colour Tags:** Choose from 6 note colours (`default`, `amber`, `sage`, `sky`, `lavender`, `rose`).
- **Light & Dark Mode:** Toggle between light and dark themes (persisted in `localStorage`).
- **Empty State Feedback:** Displays a helpful message when no notes exist or no notes match the current filter/search.

## Project Structure
```text
quick-note/
├── app.py                  # Flask server, SQLite initialization, and REST API
├── requirements.txt        # Python dependencies
├── start_quick_note.bat    # Windows one-click launcher
├── templates/
│   └── index.html          # Single-page application HTML
├── static/
│   ├── css/
│   │   └── styles.css      # Responsive styling and light/dark themes
│   └── js/
│       └── app.js          # Fetch API client, UI state, and interactions
├── tests/
│   └── test_app.py         # Automated backend and API test suite
├── .gitignore
└── README.md
```

## REST API Endpoints
- `GET /api/notes` — Retrieve all notes (supports optional `?q=` search and `?pinned=1` filter)
- `POST /api/notes` — Create and save a new note (`content` required; `title`, `color`, `pinned` optional)
- `GET /api/notes/<id>` — Retrieve a single note by ID
- `PUT /api/notes/<id>` — Update an existing note (`title`, `content`, `color`, `pinned`)
- `DELETE /api/notes/<id>` — Delete a note by ID
- `GET /api/health` — Backend health check

## Installation & Run Instructions

1. **Clone the repository:**
   ```powershell
   git clone https://github.com/deepakmurugesan272/quick-note.git
   cd quick-note
   ```
2. **Create and activate a virtual environment (if not already set up):**
   ```powershell
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   ```
3. **Install Python dependencies:**
   ```powershell
   pip install -r requirements.txt
   ```
4. **Start the Flask application:**
   ```powershell
   python app.py
   ```
   *(Or on Windows without activating the venv: `.\.venv\Scripts\python.exe app.py`, or double-click `start_quick_note.bat`.)*
5. **Open in your browser:**
   Navigate to `http://127.0.0.1:5000`.

## Running Tests

Run the automated backend, SQLite, and validation test suite:
```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```
