const NOTES_KEY = "smart_notes_notes_v1";
const VIEW_MODE_KEY = "smart_notes_view_mode";
const THEME_KEY = "smart_notes_theme";
const PIN_KEY = "smart_notes_pin_obfuscated";

const NOTE_COLORS = [
  getComputedStyle(document.documentElement)
    .getPropertyValue("--note-color-1")
    .trim(),
  getComputedStyle(document.documentElement)
    .getPropertyValue("--note-color-2")
    .trim(),
  getComputedStyle(document.documentElement)
    .getPropertyValue("--note-color-3")
    .trim(),
  getComputedStyle(document.documentElement)
    .getPropertyValue("--note-color-4")
    .trim(),
  getComputedStyle(document.documentElement)
    .getPropertyValue("--note-color-5")
    .trim(),
  getComputedStyle(document.documentElement)
    .getPropertyValue("--note-color-6")
    .trim()
];

let notes = [];
let currentViewMode = "list";
let currentTheme = "light";
let hasPin = false;
let storageAvailable = true;

let currentNote = null;
let currentNoteIsNew = false;

const homeScreen = document.getElementById("homeScreen");
const editorScreen = document.getElementById("editorScreen");
const notesContainer = document.getElementById("notesContainer");
const emptyState = document.getElementById("emptyState");
const notesCountLabel = document.getElementById("notesCountLabel");
const fabBtn = document.getElementById("fabBtn");
const viewToggleBtn = document.getElementById("viewToggleBtn");
const viewToggleIcon = document.getElementById("viewToggleIcon");
const searchInput = document.getElementById("searchInput");
const clearSearchBtn = document.getElementById("clearSearchBtn");
const searchFocusBtn = document.getElementById("searchFocusBtn");

const backFromEditorBtn = document.getElementById("backFromEditorBtn");
const noteTitleInput = document.getElementById("noteTitleInput");
const noteContent = document.getElementById("noteContent");
const editorColorStrip = document.getElementById("editorColorStrip");
const lockToggleEditorBtn = document.getElementById("lockToggleEditorBtn");
const deleteNoteBtn = document.getElementById("deleteNoteBtn");
const exportNoteBtn = document.getElementById("exportNoteBtn");
const lockStatusPill = document.getElementById("lockStatusPill");
const colorPickerBtn = document.getElementById("colorPickerBtn");
const colorPalettePopover = document.getElementById("colorPalettePopover");
const colorSwatches = document.getElementById("colorSwatches");

const toastEl = document.getElementById("toast");
const toastMessageEl = document.getElementById("toastMessage");

const drawerOverlay = document.getElementById("drawerOverlay");
const settingsDrawer = document.getElementById("settingsDrawer");
const menuBtn = document.getElementById("menuBtn");
const drawerCloseBtn = document.getElementById("drawerCloseBtn");
const themeSwitch = document.getElementById("themeSwitch");
const pinInput = document.getElementById("pinInput");
const setPinBtn = document.getElementById("setPinBtn");
const clearPinBtn = document.getElementById("clearPinBtn");
const menuIcon = menuBtn ? menuBtn.querySelector("i") : null;

function showToast(message) {
  toastMessageEl.textContent = message;
  toastEl.classList.add("visible");
  setTimeout(() => {
    toastEl.classList.remove("visible");
  }, 2200);
}

function safeLocalStorageGet(key) {
  if (!storageAvailable) return null;
  try {
    return localStorage.getItem(key);
  } catch (err) {
    console.error("localStorage get error:", err);
    storageAvailable = false;
    showToast("Storage not available; notes won't persist.");
    return null;
  }
}

function safeLocalStorageSet(key, value) {
  if (!storageAvailable) return;
  try {
    localStorage.setItem(key, value);
  } catch (err) {
    console.error("localStorage set error:", err);
    storageAvailable = false;
    showToast("Storage full or blocked; changes won't be saved.");
  }
}

function stripHtml(html) {
  const tmp = document.createElement("div");
  tmp.innerHTML = html || "";
  return (tmp.textContent || "").trim();
}

function formatDateTime(ts) {
  const d = new Date(ts);
  if (isNaN(d)) return "";
  return (
    d.toLocaleDateString(undefined, { month: "short", day: "numeric" }) +
    " · " +
    d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
  );
}

function obfuscatePin(pin) {
  return btoa(pin.split("").reverse().join(""));
}

function deobfuscatePin(obfuscated) {
  try {
    return atob(obfuscated).split("").reverse().join("");
  } catch {
    return "";
  }
}

function getStoredPin() {
  const val = safeLocalStorageGet(PIN_KEY);
  if (!val) return null;
  return deobfuscatePin(val);
}

function verifyPinFlow() {
  const storedPin = getStoredPin();
  if (!storedPin) {
    showToast("Set up a PIN in Settings first.");
    return false;
  }
  const entered = window.prompt("Enter your 4-digit PIN to continue:");
  if (entered === null) return false;
  if (!/^\d{4}$/.test(entered)) {
    showToast("PIN must be 4 digits.");
    return false;
  }
  if (entered === storedPin) return true;
  showToast("Incorrect PIN.");
  return false;
}

function setTheme(theme) {
  currentTheme = theme;
  if (theme === "dark") {
    document.body.classList.add("dark-theme");
    themeSwitch.classList.add("on");
  } else {
    document.body.classList.remove("dark-theme");
    themeSwitch.classList.remove("on");
  }
  safeLocalStorageSet(THEME_KEY, theme);
}

function setViewMode(mode) {
  currentViewMode = mode;
  if (mode === "card") {
    notesContainer.classList.add("card-view");
    notesContainer.classList.remove("list-view");
    viewToggleIcon.classList.remove("fa-grip-horizontal");
    viewToggleIcon.classList.add("fa-list");
  } else {
    notesContainer.classList.remove("card-view");
    notesContainer.classList.add("list-view");
    viewToggleIcon.classList.add("fa-grip-horizontal");
    viewToggleIcon.classList.remove("fa-list");
  }
  safeLocalStorageSet(VIEW_MODE_KEY, mode);
}

function updateNotesCountLabel(count) {
  const suffix = count === 1 ? "note" : "notes";
  notesCountLabel.textContent = `${count} ${suffix}`;
}

function loadInitialState() {
  try {
    const raw = safeLocalStorageGet(NOTES_KEY);
    notes = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(notes)) notes = [];
  } catch (err) {
    console.error("Failed to parse stored notes:", err);
    notes = [];
  }

  const storedView = safeLocalStorageGet(VIEW_MODE_KEY);
  if (storedView === "card" || storedView === "list") {
    currentViewMode = storedView;
  }

  const storedTheme = safeLocalStorageGet(THEME_KEY);
  if (storedTheme === "dark" || storedTheme === "light") {
    currentTheme = storedTheme;
  }

  hasPin = Boolean(getStoredPin());
}

function saveNotesToLocalStorage() {
  try {
    safeLocalStorageSet(NOTES_KEY, JSON.stringify(notes));
  } catch (err) {
    console.error("Could not save notes:", err);
  }
}

function renderNotes() {
  const query = (searchInput.value || "").toLowerCase().trim();
  notesContainer.innerHTML = "";

  const filtered = notes.filter((note) => {
    if (!query) return true;
    const title = (note.title || "").toLowerCase();
    const textContent = stripHtml(note.content || "").toLowerCase();
    return title.includes(query) || textContent.includes(query);
  });

  if (!filtered.length) {
    emptyState.classList.remove("hidden");
  } else {
    emptyState.classList.add("hidden");
  }
  updateNotesCountLabel(filtered.length);

  filtered.forEach((note) => {
    const card = document.createElement("article");
    card.className = "note-item" + (currentViewMode === "card" ? " card" : "");
    card.dataset.id = note.id;
    if (note.locked) card.classList.add("locked");

    const colorStripe = document.createElement("div");
    colorStripe.className = "note-color-stripe";
    colorStripe.style.background = note.color || NOTE_COLORS[0];

    if (currentViewMode === "card") {
      const inner = document.createElement("div");
      inner.className = "note-item-inner";

      const titleRow = document.createElement("div");
      titleRow.className = "note-title-row";

      const titleEl = document.createElement("div");
      titleEl.className = "note-title";
      titleEl.textContent = note.title || "Untitled";

      const actionsWrap = document.createElement("div");
      actionsWrap.className = "note-actions";

      const lockBtn = document.createElement("button");
      lockBtn.className = "note-lock-btn";
      lockBtn.innerHTML = `<i class="fas ${note.locked ? "fa-lock" : "fa-lock-open"}"></i>`;
      lockBtn.title = note.locked ? "Unlock note" : "Lock note";

      actionsWrap.appendChild(lockBtn);
      titleRow.appendChild(titleEl);
      titleRow.appendChild(actionsWrap);

      const preview = document.createElement("div");
      preview.className = "note-preview";
      preview.textContent = note.locked
        ? ""
        : stripHtml(note.content || "") || "No additional content";

      const meta = document.createElement("div");
      meta.className = "note-meta";
      meta.textContent = formatDateTime(note.updatedAt || note.createdAt);

      inner.appendChild(titleRow);
      inner.appendChild(preview);

      const footerRow = document.createElement("div");
      footerRow.style.display = "flex";
      footerRow.style.alignItems = "center";
      footerRow.style.justifyContent = "space-between";
      footerRow.style.marginTop = "4px";

      const badge = document.createElement("span");
      badge.className = "note-badge";
      badge.textContent = note.locked ? "Locked" : "Quick note";

      footerRow.appendChild(badge);
      footerRow.appendChild(meta);
      inner.appendChild(footerRow);

      card.appendChild(colorStripe);
      card.appendChild(inner);

      card.addEventListener("click", (e) => {
        if (e.target.closest(".note-lock-btn")) return;
        handleOpenNoteFromList(note);
      });

      lockBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        handleLockToggle(note);
      });
    } else {
      const main = document.createElement("div");
      main.className = "note-main";

      const titleRow = document.createElement("div");
      titleRow.className = "note-title-row";

      const titleEl = document.createElement("div");
      titleEl.className = "note-title";
      titleEl.textContent = note.title || "Untitled";

      const actions = document.createElement("div");
      actions.className = "note-actions";

      const badge = document.createElement("span");
      badge.className = "note-badge";
      badge.textContent = note.locked ? "Locked" : "Note";

      const lockBtn = document.createElement("button");
      lockBtn.className = "note-lock-btn";
      lockBtn.innerHTML = `<i class="fas ${note.locked ? "fa-lock" : "fa-lock-open"}"></i>`;

      actions.appendChild(badge);
      actions.appendChild(lockBtn);

      titleRow.appendChild(titleEl);
      titleRow.appendChild(actions);

      const preview = document.createElement("div");
      preview.className = "note-preview";
      preview.textContent = note.locked
        ? ""
        : stripHtml(note.content || "") || "No additional content";

      const meta = document.createElement("div");
      meta.className = "note-meta";
      meta.textContent = formatDateTime(note.updatedAt || note.createdAt);

      main.appendChild(titleRow);
      main.appendChild(preview);
      main.appendChild(meta);

      card.appendChild(colorStripe);
      card.appendChild(main);

      card.addEventListener("click", (e) => {
        if (e.target.closest(".note-lock-btn")) return;
        handleOpenNoteFromList(note);
      });

      lockBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        handleLockToggle(note);
      });
    }

    notesContainer.appendChild(card);
  });
}

function showHomeScreen() {
  homeScreen.classList.add("active");
  editorScreen.classList.remove("active");
  fabBtn.classList.remove("hidden");
  colorPalettePopover.classList.remove("visible");
  currentNote = null;
  currentNoteIsNew = false;
}

function showEditorScreen() {
  homeScreen.classList.remove("active");
  editorScreen.classList.add("active");
  fabBtn.classList.add("hidden");
  setTimeout(() => noteTitleInput.focus(), 60);
}

function populateEditorWithNote(note) {
  const color = note.color || NOTE_COLORS[0];
  editorColorStrip.style.background = color;
  noteTitleInput.value = note.title || "";
  noteContent.innerHTML = note.content || "";
  updateLockUi(note.locked);
  updateColorSwatchSelection(color);
}

function updateLockUi(isLocked) {
  const pillIcon = lockStatusPill.querySelector("i");
  const pillText = lockStatusPill.querySelector("span");
  const btnIcon = lockToggleEditorBtn.querySelector("i");

  if (isLocked) {
    pillIcon.className = "fas fa-lock";
    pillText.textContent = "Locked";
    btnIcon.className = "fas fa-lock";
  } else {
    pillIcon.className = "fas fa-lock-open";
    pillText.textContent = "Unlocked";
    btnIcon.className = "fas fa-lock-open";
  }
}

function saveCurrentNoteFromEditor() {
  if (!currentNote) return;
  const title = noteTitleInput.value.trim();
  const contentHtml = noteContent.innerHTML.trim();
  const plain = stripHtml(contentHtml);

  if (currentNoteIsNew && !title && !plain) {
    currentNote = null;
    currentNoteIsNew = false;
    return;
  }

  currentNote.title = title || "Untitled";
  currentNote.content = contentHtml;
  currentNote.updatedAt = Date.now();

  if (currentNoteIsNew) {
    notes.unshift(currentNote);
    currentNoteIsNew = false;
  } else {
    const idx = notes.findIndex((n) => n.id === currentNote.id);
    if (idx !== -1) {
      notes[idx] = currentNote;
    } else {
      notes.unshift(currentNote);
    }
  }

  saveNotesToLocalStorage();
  renderNotes();
}

function startNewNote() {
  currentNoteIsNew = true;
  currentNote = {
    id: Date.now().toString(),
    title: "",
    content: "",
    color: NOTE_COLORS[0],
    locked: false,
    createdAt: Date.now(),
    updatedAt: Date.now()
  };
  populateEditorWithNote(currentNote);
  showEditorScreen();
}

function handleOpenNoteFromList(note) {
  if (note.locked && hasPin) {
    if (!verifyPinFlow()) return;
  }
  currentNoteIsNew = false;
  currentNote = { ...note };
  populateEditorWithNote(currentNote);
  showEditorScreen();
}

function handleDeleteCurrentNote() {
  if (!currentNote) {
    showHomeScreen();
    return;
  }
  const title = currentNote.title || "this note";
  const confirmed = window.confirm(`Delete "${title}" permanently?`);
  if (!confirmed) return;

  notes = notes.filter((n) => n.id !== currentNote.id);
  saveNotesToLocalStorage();
  renderNotes();
  showToast("Note deleted.");
  showHomeScreen();
}

function updateColorSwatchSelection(selectedColor) {
  const swatches = colorSwatches.querySelectorAll(".color-swatch");
  swatches.forEach((swatch) => {
    const color = swatch.dataset.color;
    if (color === selectedColor) {
      swatch.classList.add("selected");
    } else {
      swatch.classList.remove("selected");
    }
  });
}

function handleLockToggle(note) {
  if (!hasPin) {
    showToast("Set a PIN in Settings first.");
    return;
  }
  const ok = verifyPinFlow();
  if (!ok) return;

  const targetId = note.id;
  const idx = notes.findIndex((n) => n.id === targetId);
  if (idx === -1) return;

  notes[idx].locked = !notes[idx].locked;
  notes[idx].updatedAt = Date.now();
  saveNotesToLocalStorage();
  renderNotes();

  showToast(notes[idx].locked ? "Note locked." : "Note unlocked.");

  if (currentNote && currentNote.id === targetId) {
    currentNote.locked = notes[idx].locked;
    updateLockUi(currentNote.locked);
  }
}

function handlePinSetup() {
  const raw = (pinInput.value || "").trim();
  if (!/^\d{4}$/.test(raw)) {
    showToast("PIN must be exactly 4 digits.");
    return;
  }
  const obfuscated = obfuscatePin(raw);
  safeLocalStorageSet(PIN_KEY, obfuscated);
  hasPin = true;
  showToast("PIN updated.");
  pinInput.value = "";
}

function handlePinClear() {
  if (!hasPin) {
    showToast("No PIN is set.");
    return;
  }
  const confirmed = window.confirm(
    "Clear the current PIN? Locked notes will open without a code."
  );
  if (!confirmed) return;
  try {
    localStorage.removeItem(PIN_KEY);
  } catch (err) {
    console.error("Failed to clear PIN:", err);
  }
  hasPin = false;
  showToast("PIN cleared.");
}

document.addEventListener("DOMContentLoaded", () => {
  loadInitialState();
  setTheme(currentTheme);
  setViewMode(currentViewMode);

  NOTE_COLORS.forEach((color, index) => {
    const swatch = document.createElement("div");
    swatch.className = "color-swatch";
    swatch.style.background = color;
    swatch.dataset.color = color;
    swatch.addEventListener("click", () => {
      if (!currentNote) return;
      currentNote.color = color;
      editorColorStrip.style.background = color;
      updateColorSwatchSelection(color);
    });
    colorSwatches.appendChild(swatch);
    if (index === 0) swatch.classList.add("selected");
  });

  renderNotes();
});

fabBtn.addEventListener("click", () => {
  startNewNote();
});

viewToggleBtn.addEventListener("click", () => {
  const newMode = currentViewMode === "list" ? "card" : "list";

  notesContainer.classList.add("view-transition-out");

  setTimeout(() => {
    setViewMode(newMode);
    renderNotes();

    notesContainer.classList.remove("view-transition-out");

    requestAnimationFrame(() => {
      notesContainer.classList.add("view-transition-in");
      setTimeout(() => {
        notesContainer.classList.remove("view-transition-in");
      }, 260);
    });
  }, 160);
});

searchInput.addEventListener("input", () => {
  renderNotes();
});

clearSearchBtn.addEventListener("click", () => {
  searchInput.value = "";
  renderNotes();
  searchInput.blur();
});

searchFocusBtn.addEventListener("click", () => {
  searchInput.focus();
});

backFromEditorBtn.addEventListener("click", () => {
  saveCurrentNoteFromEditor();
  showHomeScreen();
});

deleteNoteBtn.addEventListener("click", () => {
  handleDeleteCurrentNote();
});

exportNoteBtn.addEventListener("click", () => {
  if (!currentNote) {
    showToast("Nothing to export.");
    return;
  }
  saveCurrentNoteFromEditor();
  const plainText = `${currentNote.title || "Untitled"}\n\n${stripHtml(
    currentNote.content || ""
  )}`;
  const blob = new Blob([plainText], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const safeTitle = (currentNote.title || "note")
    .replace(/[^\w\-]+/g, "_")
    .slice(0, 40);
  a.href = url;
  a.download = `${safeTitle || "note"}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast("Note exported.");
});

lockToggleEditorBtn.addEventListener("click", () => {
  if (!currentNote) {
    showToast("Create or open a note first.");
    return;
  }
  if (!hasPin) {
    showToast("Set a PIN in Settings first.");
    return;
  }
  if (!verifyPinFlow()) return;

  saveCurrentNoteFromEditor();
  const idx = notes.findIndex((n) => n.id === currentNote.id);
  if (idx === -1) return;

  notes[idx].locked = !notes[idx].locked;
  notes[idx].updatedAt = Date.now();
  saveNotesToLocalStorage();
  currentNote.locked = notes[idx].locked;
  updateLockUi(currentNote.locked);
  renderNotes();
  showToast(currentNote.locked ? "Note locked." : "Note unlocked.");
});

document.querySelectorAll(".format-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const cmd = btn.dataset.command;
    noteContent.focus();
    document.execCommand(cmd, false, null);
  });
});

function openDrawer() {
  settingsDrawer.classList.add("open");
  drawerOverlay.classList.add("visible");
  if (menuIcon) {
    menuIcon.classList.remove("fa-bars");
    menuIcon.classList.add("fa-times");
  }
  menuBtn.classList.add("menu-open");
}

function closeDrawer() {
  settingsDrawer.classList.remove("open");
  drawerOverlay.classList.remove("visible");
  if (menuIcon) {
    menuIcon.classList.remove("fa-times");
    menuIcon.classList.add("fa-bars");
  }
  menuBtn.classList.remove("menu-open");
}

menuBtn.addEventListener("click", openDrawer);
drawerCloseBtn.addEventListener("click", closeDrawer);
drawerOverlay.addEventListener("click", closeDrawer);

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeDrawer();
    colorPalettePopover.classList.remove("visible");
  }
});

themeSwitch.addEventListener("click", () => {
  document.body.classList.add("theme-transition"); 

  const next = currentTheme === "light" ? "dark" : "light";
  setTheme(next);
  setTimeout(() => {
    document.body.classList.remove("theme-transition");
  }, 80);
});

setPinBtn.addEventListener("click", handlePinSetup);
clearPinBtn.addEventListener("click", handlePinClear);

colorPickerBtn.addEventListener("click", () => {
  const isVisible = colorPalettePopover.classList.contains("visible");
  if (isVisible) {
    colorPalettePopover.classList.remove("visible");
  } else {
    colorPalettePopover.classList.add("visible");
  }
});

document.addEventListener("click", (e) => {
  if (
    colorPalettePopover.classList.contains("visible") &&
    !colorPalettePopover.contains(e.target) &&
    e.target !== colorPickerBtn &&
    !colorPickerBtn.contains(e.target)
  ) {
    colorPalettePopover.classList.remove("visible");
  }
});

document.addEventListener("drop", (e) => {
  if (e.target === noteContent) e.preventDefault();
});