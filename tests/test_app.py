import tempfile
import unittest
from pathlib import Path

from app import create_app


class QuickNoteApiTestCase(unittest.TestCase):
    def setUp(self):
        self.tmp_dir = tempfile.TemporaryDirectory()
        self.db_path = Path(self.tmp_dir.name) / "test_notes.db"
        self.app = create_app({"TESTING": True, "DATABASE": str(self.db_path)})
        self.client = self.app.test_client()

    def tearDown(self):
        self.tmp_dir.cleanup()

    def test_index_and_static_assets(self):
        resp = self.client.get("/")
        self.assertEqual(resp.status_code, 200)
        html = resp.get_data(as_text=True)
        self.assertIn("Quick-Note", html)
        self.assertIn("<textarea", html)

        css_resp = self.client.get("/static/css/styles.css")
        self.assertEqual(css_resp.status_code, 200)
        self.assertIn(".notes-grid", css_resp.get_data(as_text=True))
        css_resp.close()

        js_resp = self.client.get("/static/js/app.js")
        self.assertEqual(js_resp.status_code, 200)
        self.assertIn("/api/notes", js_resp.get_data(as_text=True))
        js_resp.close()

    def test_health_endpoint(self):
        resp = self.client.get("/api/health")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.get_json(), {"status": "ok"})

    def test_crud_note_lifecycle(self):
        # Initially empty
        list_resp = self.client.get("/api/notes")
        self.assertEqual(list_resp.status_code, 200)
        self.assertEqual(list_resp.get_json()["notes"], [])

        # Create note
        create_resp = self.client.post(
            "/api/notes",
            json={
                "title": "Grocery List",
                "content": "Milk, Eggs, Bread",
                "color": "amber",
                "pinned": True,
            },
        )
        self.assertEqual(create_resp.status_code, 201)
        created = create_resp.get_json()["note"]
        self.assertEqual(created["title"], "Grocery List")
        self.assertEqual(created["content"], "Milk, Eggs, Bread")
        self.assertEqual(created["color"], "amber")
        self.assertTrue(created["pinned"])

        note_id = created["id"]

        # Read single note
        get_resp = self.client.get(f"/api/notes/{note_id}")
        self.assertEqual(get_resp.status_code, 200)
        self.assertEqual(get_resp.get_json()["note"]["id"], note_id)

        # Update note
        update_resp = self.client.put(
            f"/api/notes/{note_id}",
            json={"content": "Milk, Eggs, Bread, Coffee", "pinned": False, "color": "sage"},
        )
        self.assertEqual(update_resp.status_code, 200)
        updated = update_resp.get_json()["note"]
        self.assertEqual(updated["content"], "Milk, Eggs, Bread, Coffee")
        self.assertFalse(updated["pinned"])
        self.assertEqual(updated["color"], "sage")

        # Search and pinned filter
        search_resp = self.client.get("/api/notes?q=Coffee")
        self.assertEqual(search_resp.status_code, 200)
        self.assertEqual(len(search_resp.get_json()["notes"]), 1)

        pinned_resp = self.client.get("/api/notes?pinned=1")
        self.assertEqual(pinned_resp.status_code, 200)
        self.assertEqual(pinned_resp.get_json()["notes"], [])

        # Delete note
        delete_resp = self.client.delete(f"/api/notes/{note_id}")
        self.assertEqual(delete_resp.status_code, 200)
        self.assertEqual(delete_resp.get_json(), {"deleted_id": note_id})

        # Verify deleted
        missing_resp = self.client.get(f"/api/notes/{note_id}")
        self.assertEqual(missing_resp.status_code, 404)
        self.assertEqual(self.client.put(f"/api/notes/{note_id}", json={"content": "x"}).status_code, 404)
        self.assertEqual(self.client.delete(f"/api/notes/{note_id}").status_code, 404)

    def test_validation_rejects_empty_content_and_invalid_color(self):
        empty_resp = self.client.post("/api/notes", json={"title": "Empty", "content": "   "})
        self.assertEqual(empty_resp.status_code, 400)

        color_resp = self.client.post(
            "/api/notes", json={"content": "Valid note", "color": "neon-green"}
        )
        self.assertEqual(color_resp.status_code, 400)


if __name__ == "__main__":
    unittest.main()
