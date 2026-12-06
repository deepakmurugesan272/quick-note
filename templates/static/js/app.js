(() => {
  const state = {
    notes: [],
    filter: "all",
    search: "",
    composerColor: "default",
    composerPinned: false,
    editingId: null,
    editColor: "default",
    editPinned: false,
    confirmDeleteId: null,
  };

  // DOM elements
  const noteForm = document.getElementById("note-form");
  const titleInput = document.getElementById("note-title");
  const contentInput = document.getElementById("note-content");
  const composerPinBtn = document.getElementById("composer-pin-btn");
  const clearBtn = document.getElementById("clear-btn");
  const saveBtn = document.getElementById("save-btn");
  const charCount = document.getElementById("char-count");
  const composerDots = noteForm.querySelectorAll(".color-dot");

  const searchInput = document.getElementById("search-input");
  const filterAllBtn = document.getElementById("filter-all");
  const filterPinnedBtn = document.getElementById("filter-pinned");
  const countAllEl = document.getElementById("count-all");
  const countPinnedEl = document.getElementById("count-pinned");
  const statusLabel = document.getElementById("status-label");
  const notesGrid = document.getElementById("notes-grid");
  const emptyState = document.getElementById("empty-state");
  const emptyTitle = document.getElementById("empty-title");
  const emptyDescription = document.getElementById("empty-description");

  const editModal = document.getElementById("edit-modal");
  const modalCard = editModal.querySelector(".modal-card");
  const editForm = document.getElementById("edit-form");
  const editTitle = document.getElementById("edit-title");
  const editContent = document.getElementById("edit-content");
  const editTimestamps = document.getElementById("edit-timestamps");
  const modalPinBtn = document.getElementById("modal-pin-btn");
  const modalCloseBtn = document.getElementById("modal-close-btn");
  const modalCancelBtn = document.getElementById("modal-cancel-btn");
  const modalDeleteBtn = document.getElementById("modal-delete-btn");
  const modalSaveBtn = document.getElementById("modal-save-btn");
  const editDots = document.querySelectorAll("#edit-color-picker .color-dot");

  const themeToggle = document.getElementById("theme-toggle");
  const themeIconSun = document.getElementById("theme-icon-sun");
  const themeIconMoon = document.getElementById("theme-icon-moon");
  const toastContainer = document.getElementById("toast-container");

  // Theme
  function initTheme() {
    const saved = localStorage.getItem("quick-note-theme");
    const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    applyTheme(saved || (prefersDark ? "dark" : "light"));
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("quick-note-theme", theme);
    const isDark = theme === "dark";
    themeIconSun.classList.toggle("hidden", !isDark);
    themeIconMoon.classList.toggle("hidden", isDark);
  }

  themeToggle.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
    applyTheme(current === "dark" ? "light" : "dark");
  });

  // Toast
  function showToast(message, isError = false) {
    const toast = document.createElement("div");
    toast.className = `toast${isError ? " error" : ""}`;
    toast.textContent = message;
    toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 2800);
  }

  // API helpers
  async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
      headers: { "Content-Type": "application/json" },
      ...options,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error || "Something went wrong.");
    }
    return data;
  }

  async function loadNotes() {
    try {
      const data = await apiRequest("/api/notes");
      state.notes = data.notes || [];
      render();
    } catch (err) {
      showToast(err.message, true);
    }
  }

  // Formatting helpers
  function formatRelativeTime(isoString) {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return "";
    const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
    if (diffSec < 60) return "Just now";
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    return date.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: date.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined,
    });
  }

  function formatFullTime(isoString) {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }

  function autoResizeTextarea(el) {
    el.style.height = "auto";
    el.style.height = `${Math.max(el.scrollHeight, 104)}px`;
  }

  function updateCharCount() {
    const len = contentInput.value.length;
    const words = contentInput.value.trim() ? contentInput.value.trim().split(/\s+/).length : 0;
    charCount.textContent = `${len} chars · ${words} ${words === 1 ? "word" : "words"}`;
  }

  // Composer controls
  function setComposerColor(color) {
    state.composerColor = color;
    noteForm.setAttribute("data-color", color);
    composerDots.forEach((dot) => {
      dot.classList.toggle("active", dot.dataset.color === color);
    });
  }

  function setComposerPinned(pinned) {
    state.composerPinned = pinned;
    composerPinBtn.classList.toggle("active", pinned);
    composerPinBtn.setAttribute("aria-pressed", String(pinned));
  }

  function resetComposer() {
    titleInput.value = "";
    contentInput.value = "";
    contentInput.style.height = "";
    setComposerColor("default");
    setComposerPinned(false);
    updateCharCount();
  }

  composerDots.forEach((dot) => {
    dot.addEventListener("click", () => setComposerColor(dot.dataset.color));
  });

  composerPinBtn.addEventListener("click", () => {
    setComposerPinned(!state.composerPinned);
  });

  clearBtn.addEventListener("click", () => {
    resetComposer();
    contentInput.focus();
  });

  contentInput.addEventListener("input", () => {
    autoResizeTextarea(contentInput);
    updateCharCount();
  });

  contentInput.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      noteForm.requestSubmit();
    }
  });

  noteForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const content = contentInput.value.trim();
    const title = titleInput.value.trim();

    if (!content) {
      showToast("Please write something before saving.", true);
      contentInput.focus();
      return;
    }

    saveBtn.disabled = true;
    try {
      const data = await apiRequest("/api/notes", {
        method: "POST",
        body: JSON.stringify({
          title,
          content,
          color: state.composerColor,
          pinned: state.composerPinned,
        }),
      });
      state.notes.unshift(data.note);
      sortNotes();
      resetComposer();
      render();
      showToast("Note saved");
    } catch (err) {
      showToast(err.message, true);
    } finally {
      saveBtn.disabled = false;
    }
  });

  function sortNotes() {
    state.notes.sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      const dateDiff = new Date(b.updated_at) - new Date(a.updated_at);
      if (dateDiff !== 0) return dateDiff;
      return b.id - a.id;
    });
  }

  // Filtering & Searching
  function getFilteredNotes() {
    const q = state.search.trim().toLowerCase();
    return state.notes.filter((note) => {
      if (state.filter === "pinned" && !note.pinned) return false;
      if (!q) return true;
      return (
        note.title.toLowerCase().includes(q) ||
        note.content.toLowerCase().includes(q)
      );
    });
  }

  searchInput.addEventListener("input", (event) => {
    state.search = event.target.value;
    state.confirmDeleteId = null;
    render();
  });

  [filterAllBtn, filterPinnedBtn].forEach((btn) => {
    btn.addEventListener("click", () => {
      state.filter = btn.dataset.filter;
      state.confirmDeleteId = null;
      filterAllBtn.classList.toggle("active", state.filter === "all");
      filterAllBtn.setAttribute("aria-selected", String(state.filter === "all"));
      filterPinnedBtn.classList.toggle("active", state.filter === "pinned");
      filterPinnedBtn.setAttribute("aria-selected", String(state.filter === "pinned"));
      render();
    });
  });

  // Note Actions
  async function togglePin(note) {
    try {
      const data = await apiRequest(`/api/notes/${note.id}`, {
        method: "PUT",
        body: JSON.stringify({ pinned: !note.pinned }),
      });
      const idx = state.notes.findIndex((n) => n.id === note.id);
      if (idx !== -1) state.notes[idx] = data.note;
      sortNotes();
      render();
      showToast(data.note.pinned ? "Note pinned" : "Note unpinned");
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function deleteNote(noteId) {
    try {
      await apiRequest(`/api/notes/${noteId}`, { method: "DELETE" });
      state.notes = state.notes.filter((n) => n.id !== noteId);
      if (state.editingId === noteId) closeModal();
      state.confirmDeleteId = null;
      render();
      showToast("Note deleted");
    } catch (err) {
      showToast(err.message, true);
    }
  }

  // Modal Edit
  function setEditColor(color) {
    state.editColor = color;
    modalCard.setAttribute("data-color", color);
    editDots.forEach((dot) => {
      dot.classList.toggle("active", dot.dataset.color === color);
    });
  }

  function setEditPinned(pinned) {
    state.editPinned = pinned;
    modalPinBtn.classList.toggle("active", pinned);
    modalPinBtn.setAttribute("aria-pressed", String(pinned));
  }

  function openModal(note) {
    state.editingId = note.id;
    editTitle.value = note.title;
    editContent.value = note.content;
    setEditColor(note.color || "default");
    setEditPinned(Boolean(note.pinned));
    editTimestamps.textContent = `Updated ${formatFullTime(note.updated_at)}`;
    editModal.classList.remove("hidden");
    document.body.style.overflow = "hidden";
    editContent.focus();
  }

  function closeModal() {
    state.editingId = null;
    editModal.classList.add("hidden");
    document.body.style.overflow = "";
  }

  editDots.forEach((dot) => {
    dot.addEventListener("click", () => setEditColor(dot.dataset.color));
  });

  modalPinBtn.addEventListener("click", () => {
    setEditPinned(!state.editPinned);
  });

  modalCloseBtn.addEventListener("click", closeModal);
  modalCancelBtn.addEventListener("click", closeModal);

  editModal.addEventListener("click", (event) => {
    if (event.target === editModal) closeModal();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !editModal.classList.contains("hidden")) {
      closeModal();
    }
  });

  editContent.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      editForm.requestSubmit();
    }
  });

  editForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (state.editingId === null) return;

    const content = editContent.value.trim();
    const title = editTitle.value.trim();

    if (!content) {
      showToast("Note content cannot be empty.", true);
      editContent.focus();
      return;
    }

    modalSaveBtn.disabled = true;
    try {
      const data = await apiRequest(`/api/notes/${state.editingId}`, {
        method: "PUT",
        body: JSON.stringify({
          title,
          content,
          color: state.editColor,
          pinned: state.editPinned,
        }),
      });
      const idx = state.notes.findIndex((n) => n.id === state.editingId);
      if (idx !== -1) state.notes[idx] = data.note;
      sortNotes();
      closeModal();
      render();
      showToast("Note updated");
    } catch (err) {
      showToast(err.message, true);
    } finally {
      modalSaveBtn.disabled = false;
    }
  });

  modalDeleteBtn.addEventListener("click", () => {
    if (state.editingId === null) return;
    deleteNote(state.editingId);
  });

  // Rendering
  function createIconSvg(paths) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = paths;
    return svg;
  }

  function renderNoteCard(note) {
    const card = document.createElement("article");
    card.className = "note-card";
    card.setAttribute("data-color", note.color || "default");
    card.setAttribute("tabindex", "0");
    card.setAttribute("aria-label", note.title || "Untitled note");

    card.addEventListener("click", (event) => {
      if (event.target.closest("button")) return;
      openModal(note);
    });

    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && event.target === card) {
        openModal(note);
      }
    });

    if (note.title || note.pinned) {
      const header = document.createElement("div");
      header.className = "note-card-header";

      const titleEl = document.createElement("h3");
      titleEl.className = "note-card-title";
      titleEl.textContent = note.title || "Untitled";
      header.appendChild(titleEl);

      if (note.pinned) {
        const badge = document.createElement("span");
        badge.className = "note-card-pin-badge";
        badge.title = "Pinned";
        badge.appendChild(
          createIconSvg(
            '<path d="M12 17v5"></path><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"></path>'
          )
        );
        header.appendChild(badge);
      }
      card.appendChild(header);
    }

    const contentEl = document.createElement("p");
    contentEl.className = "note-card-content";
    contentEl.textContent = note.content;
    card.appendChild(contentEl);

    const footer = document.createElement("div");
    footer.className = "note-card-footer";

    const timeEl = document.createElement("span");
    timeEl.className = "note-card-time";
    timeEl.textContent = formatRelativeTime(note.updated_at);
    timeEl.title = `Updated ${formatFullTime(note.updated_at)}`;
    footer.appendChild(timeEl);

    const actions = document.createElement("div");
    actions.className = "note-card-actions";

    const pinBtn = document.createElement("button");
    pinBtn.type = "button";
    pinBtn.className = `card-action-btn${note.pinned ? " pinned" : ""}`;
    pinBtn.title = note.pinned ? "Unpin note" : "Pin note";
    pinBtn.setAttribute("aria-label", pinBtn.title);
    pinBtn.appendChild(
      createIconSvg(
        '<path d="M12 17v5"></path><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"></path>'
      )
    );
    pinBtn.addEventListener("click", () => togglePin(note));

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "card-action-btn";
    editBtn.title = "View or edit note";
    editBtn.setAttribute("aria-label", "View or edit note");
    editBtn.appendChild(
      createIconSvg(
        '<path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>'
      )
    );
    editBtn.addEventListener("click", () => openModal(note));

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    if (state.confirmDeleteId === note.id) {
      deleteBtn.className = "card-action-btn confirm-delete";
      deleteBtn.textContent = "Confirm?";
      deleteBtn.title = "Click again to delete";
      deleteBtn.setAttribute("aria-label", "Confirm delete note");
      deleteBtn.addEventListener("click", (event) => {
        event.stopPropagation();
        deleteNote(note.id);
      });
    } else {
      deleteBtn.className = "card-action-btn delete";
      deleteBtn.title = "Delete note";
      deleteBtn.setAttribute("aria-label", "Delete note");
      deleteBtn.appendChild(
        createIconSvg(
          '<polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>'
        )
      );
      deleteBtn.addEventListener("click", (event) => {
        event.stopPropagation();
        state.confirmDeleteId = note.id;
        render();
      });
    }

    actions.appendChild(pinBtn);
    actions.appendChild(editBtn);
    actions.appendChild(deleteBtn);
    footer.appendChild(actions);

    card.appendChild(footer);
    return card;
  }

  function render() {
    const pinnedCount = state.notes.filter((n) => n.pinned).length;
    countAllEl.textContent = String(state.notes.length);
    countPinnedEl.textContent = String(pinnedCount);

    const filtered = getFilteredNotes();
    notesGrid.innerHTML = "";

    if (state.search.trim()) {
      statusLabel.textContent = `Showing ${filtered.length} ${filtered.length === 1 ? "result" : "results"} for "${state.search.trim()}"`;
    } else {
      statusLabel.textContent = "";
    }

    if (filtered.length === 0) {
      emptyState.classList.remove("hidden");
      if (state.search.trim()) {
        emptyTitle.textContent = "No matching notes";
        emptyDescription.textContent = "Try a different keyword or clear the search filter.";
      } else if (state.filter === "pinned") {
        emptyTitle.textContent = "No pinned notes";
        emptyDescription.textContent = "Pin important notes to keep them at the top.";
      } else {
        emptyTitle.textContent = "No notes yet";
        emptyDescription.textContent = "Write your first note above and click Save Note.";
      }
      return;
    }

    emptyState.classList.add("hidden");
    const fragment = document.createDocumentFragment();
    filtered.forEach((note) => fragment.appendChild(renderNoteCard(note)));
    notesGrid.appendChild(fragment);
  }

  // Click outside confirm-delete resets confirmation state
  document.addEventListener("click", (event) => {
    if (state.confirmDeleteId !== null && !event.target.closest(".confirm-delete")) {
      state.confirmDeleteId = null;
      render();
    }
  });

  initTheme();
  updateCharCount();
  loadNotes();
})();
