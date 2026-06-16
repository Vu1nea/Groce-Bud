# Groce-Bud: Chrome Extension Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Groce-Bud Chrome extension — a Manifest V3 popup that reads a YouTube video's transcript, sends it to the Supabase `/analyze` Edge Function, shows the user a recipe preview, and on confirmation calls `/save`.

**Architecture:** Pure vanilla JavaScript, no bundler. Pure logic (transcript parsing, ingredient grouping, formatting) lives in `utils.js` and is unit-tested with Jest. `content.js` is injected into YouTube pages to read video metadata from `window.ytInitialPlayerResponse`. `popup.js` orchestrates: it messages the content script, fetches the transcript XML, calls the Edge Functions, and renders the preview UI.

**Tech Stack:** Vanilla JS, Chrome Extensions Manifest V3, Jest (unit tests for pure functions)

**Note on TypeScript:** The extension stays vanilla JS for v1. Chrome can't run TypeScript directly — a build step (esbuild/webpack) would be needed, adding a `dist/` folder, source maps, and build commands. For 3 small files of orchestration logic, that overhead isn't worth it. Upgrade to TypeScript with esbuild if the extension grows significantly.

**Prerequisite:** Phase 1 (Supabase) must be complete. You need your deployed project ref, anon key, and the `GROCE_BUD_SECRET` value before starting Task 7.

---

## File Map

```
extension/
  manifest.json          (MV3 extension config)
  background.js          (service worker — minimal lifecycle only)
  content.js             (injected into YouTube pages — reads ytInitialPlayerResponse)
  utils.js               (pure functions — transcript parsing, grouping, formatting)
  popup.html             (extension popup markup — links popup.css, loads utils.js/popup.js)
  popup.css              (extension popup styles)
  popup.js               (popup orchestration — calls utils, content script, Edge Functions)
  __tests__/
    utils.test.js        (Jest tests for utils.js)
  package.json           (Jest config)
```

---

## Function Inventory

Every function that gets created in this plan, grouped by file:

**`utils.js`** (pure, unit-tested in Task 3)
- `parseTranscriptJson(data)` — extracts and joins transcript text from YouTube JSON3 caption data
- `groupIngredientsByCategory(ingredients)` — buckets ingredients into the 6 fixed `CATEGORIES`
- `formatIngredient(ingredient)` — formats `quantity`, `unit`, `name` into a single display string

**`content.js`** (Task 4)
- `chrome.runtime.onMessage` listener for `GET_VIDEO_DATA` — reads `window.ytInitialPlayerResponse`, returns `{ videoUrl, videoTitle, channel, transcriptUrl }` or `{ error }`

**`popup.js`** (Task 6)
- `showError(msg)` — displays the error banner with `msg`
- `clearError()` — hides and clears the error banner
- `setStatus(msg)` — updates the status line text
- `renderPreview(recipe)` — renders the recipe title and categorized ingredient list into the DOM (uses `groupIngredientsByCategory` and `formatIngredient` from `utils.js`)
- `fetchTranscript(transcriptUrl)` — fetches the JSON3 transcript and parses it via `parseTranscriptJson`
- `analyzeVideo()` — click handler: messages the content script, fetches the transcript, calls `/analyze`, renders the preview
- `saveRecipe()` — click handler: posts the confirmed recipe to `/save`

**`background.js`** (Task 1)
- `chrome.runtime.onInstalled` listener — logs install; no other functions, lifecycle only

**Why `fetchTranscript` lives in `popup.js`, not `utils.js`:** the `utils.js`/`popup.js` split is pure vs. impure, not "transcript-related" vs. "everything else." `parseTranscriptJson`, `groupIngredientsByCategory`, and `formatIngredient` are pure (same input → same output, no I/O), which is exactly why they're trivial to unit test with Jest with zero mocking. `fetchTranscript` performs a network call (`fetch`) before handing the raw JSON to `parseTranscriptJson` — the moment I/O is involved, it loses that purity. It's really a thin orchestration wrapper (*fetch → parse*), the same role `analyzeVideo()` and `saveRecipe()` play: coordinating side effects and delegating actual logic to `utils.js`. `popup.js` isn't unit-tested in this plan (verified manually in Task 7), so moving `fetchTranscript` into `utils.js` would only mean mocking `fetch` in the Jest suite for no real benefit, and it would muddy the "this file has zero side effects" guarantee that makes `utils.js` trustworthy. If the extension grows and this orchestration logic needs unit tests later, that's the trigger to introduce a separate impure-but-testable file (e.g. `api.js`) — not worth it at the current size.

---

### Task 1: Scaffold the extension and background service worker

**Files:**
- Create: `extension/manifest.json`
- Create: `extension/background.js`

- [ ] **Step 1: Create manifest.json**

  Create `extension/manifest.json`:

  ```json
  {
    "manifest_version": 3,
    "name": "Groce-Bud",
    "version": "1.0.0",
    "description": "Extract recipes and grocery lists from YouTube cooking videos",
    "permissions": ["activeTab"],
    "host_permissions": ["https://www.youtube.com/*"],
    "action": {
      "default_popup": "popup.html",
      "default_title": "Groce-Bud"
    },
    "content_scripts": [
      {
        "matches": ["https://www.youtube.com/watch*"],
        "js": ["content.js"],
        "run_at": "document_idle"
      }
    ],
    "background": {
      "service_worker": "background.js"
    }
  }
  ```

- [ ] **Step 2: Create background.js**

  Create `extension/background.js`:

  ```javascript
  // Service worker — no persistent state needed for v1
  chrome.runtime.onInstalled.addListener(() => {
    console.log("Groce-Bud installed");
  });
  ```

- [ ] **Step 3: Load the extension unpacked to confirm Chrome accepts it**

  1. Open Chrome → `chrome://extensions`
  2. Enable "Developer mode" (top right toggle)
  3. Click "Load unpacked" → select the `extension/` folder
  4. Confirm Groce-Bud appears in the list without errors

- [ ] **Step 4: Commit**

  ```bash
  git add extension/manifest.json extension/background.js
  git commit -m "feat: scaffold chrome extension with manifest v3"
  ```

---

### Task 2: Set up Jest for unit testing

**Files:**
- Create: `extension/package.json`

- [ ] **Step 1: Initialize package.json and install Jest**

  From the `extension/` directory:

  ```bash
  cd extension
  npm init -y
  npm install --save-dev jest
  ```

- [ ] **Step 2: Configure Jest in package.json**

  Edit `extension/package.json` to add the test script and Jest config:

  ```json
  {
    "name": "groce-bud-extension",
    "version": "1.0.0",
    "scripts": {
      "test": "jest"
    },
    "devDependencies": {
      "jest": "^29.0.0"
    },
    "jest": {
      "testEnvironment": "node",
      "testMatch": ["**/__tests__/**/*.test.js"]
    }
  }
  ```

- [ ] **Step 3: Verify Jest runs (with no tests yet)**

  ```bash
  npm test
  ```
  Expected: `No tests found` — Jest is configured and working.

- [ ] **Step 4: Commit**

  ```bash
  git add extension/package.json extension/package-lock.json
  git commit -m "chore: add jest for extension unit tests"
  ```

---

### Task 3: Write utils.js pure functions (TDD)

**Files:**
- Create: `extension/__tests__/utils.test.js`
- Create: `extension/utils.js`

- [ ] **Step 1: Write the failing tests**

  Create `extension/__tests__/utils.test.js`:

  ```javascript
  const {
    parseTranscriptJson,
    groupIngredientsByCategory,
    formatIngredient,
    CATEGORIES,
  } = require("../utils.js");

  describe("parseTranscriptJson", () => {
    it("extracts and joins text segments from YouTube JSON3 transcript", () => {
      const data = {
        events: [
          { tStartMs: 500, segs: [{ utf8: "Hello everyone" }] },
          { tStartMs: 2500, segs: [{ utf8: "today we cook pasta" }] },
        ],
      };
      expect(parseTranscriptJson(data)).toBe("Hello everyone today we cook pasta");
    });

    it("collapses multiple whitespace characters into single spaces", () => {
      const data = {
        events: [{ tStartMs: 0, segs: [{ utf8: "  too   many   spaces  " }] }],
      };
      expect(parseTranscriptJson(data)).toBe("too many spaces");
    });

    it("skips events with no segs (e.g. chapter markers)", () => {
      const data = {
        events: [
          { tStartMs: 0 },
          { tStartMs: 500, segs: [{ utf8: "hello" }] },
        ],
      };
      expect(parseTranscriptJson(data)).toBe("hello");
    });

    it("returns empty string for empty events array", () => {
      expect(parseTranscriptJson({ events: [] })).toBe("");
    });
  });

  describe("groupIngredientsByCategory", () => {
    it("groups ingredients into their categories", () => {
      const ingredients = [
        { name: "garlic", quantity: "2", unit: "cloves", category: "produce" },
        { name: "eggs", quantity: "3", unit: "", category: "dairy" },
        { name: "olive oil", quantity: "2", unit: "tbsp", category: "pantry" },
      ];
      const result = groupIngredientsByCategory(ingredients);
      expect(result.produce).toHaveLength(1);
      expect(result.dairy).toHaveLength(1);
      expect(result.pantry).toHaveLength(1);
      expect(result.meat).toHaveLength(0);
    });

    it("puts ingredients with unknown category into 'other'", () => {
      const ingredients = [
        { name: "mystery item", quantity: "1", unit: "", category: "unknown" },
      ];
      const result = groupIngredientsByCategory(ingredients);
      expect(result.other).toHaveLength(1);
    });

    it("returns all category keys even when empty", () => {
      const result = groupIngredientsByCategory([]);
      CATEGORIES.forEach((cat) => {
        expect(result).toHaveProperty(cat);
        expect(result[cat]).toHaveLength(0);
      });
    });
  });

  describe("formatIngredient", () => {
    it("formats quantity, unit, and name together", () => {
      const ing = { name: "spaghetti", quantity: "200", unit: "g", category: "pantry" };
      expect(formatIngredient(ing)).toBe("200 g spaghetti");
    });

    it("omits unit when it is an empty string", () => {
      const ing = { name: "eggs", quantity: "2", unit: "", category: "dairy" };
      expect(formatIngredient(ing)).toBe("2 eggs");
    });

    it("handles 'to taste' quantity", () => {
      const ing = { name: "salt", quantity: "to taste", unit: "", category: "spices" };
      expect(formatIngredient(ing)).toBe("to taste salt");
    });
  });
  ```

- [ ] **Step 2: Run tests to confirm they fail**

  From `extension/`:
  ```bash
  npm test
  ```
  Expected: `Cannot find module '../utils.js'`

- [ ] **Step 3: Write the utils.js implementation**

  Create `extension/utils.js`:

  ```javascript
  const CATEGORIES = ["produce", "dairy", "meat", "pantry", "spices", "other"];

  function parseTranscriptJson(data) {
    return (data.events ?? [])
      .filter((e) => e.segs)
      .flatMap((e) => e.segs.map((s) => s.utf8 ?? ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function groupIngredientsByCategory(ingredients) {
    const grouped = {};
    CATEGORIES.forEach((c) => (grouped[c] = []));
    ingredients.forEach((ing) => {
      const cat = CATEGORIES.includes(ing.category) ? ing.category : "other";
      grouped[cat].push(ing);
    });
    return grouped;
  }

  function formatIngredient(ing) {
    const parts = [ing.quantity];
    if (ing.unit) parts.push(ing.unit);
    parts.push(ing.name);
    return parts.join(" ");
  }

  if (typeof module !== "undefined") {
    module.exports = {
      CATEGORIES,
      parseTranscriptJson,
      groupIngredientsByCategory,
      formatIngredient,
    };
  }
  ```

- [ ] **Step 4: Run tests to confirm they pass**

  ```bash
  npm test
  ```
  Expected: `9 passed | 0 failed`

- [ ] **Step 5: Commit**

  ```bash
  git add extension/utils.js extension/__tests__/utils.test.js
  git commit -m "feat: add utils.js with transcript parsing and ingredient grouping (tested)"
  ```

---

### Task 4: Write the content script

**Files:**
- Create: `extension/content.js`

- [ ] **Step 1: Write content.js**

  Create `extension/content.js`:

  ```javascript
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.type !== "GET_VIDEO_DATA") return;

    const player = window.ytInitialPlayerResponse;
    if (!player) {
      sendResponse({ error: "Video data not found. Try refreshing the page." });
      return;
    }

    const details = player.videoDetails;
    const tracks =
      player.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [];

    const track =
      tracks.find((t) => t.languageCode === "en") ||
      tracks.find((t) => t.languageCode?.startsWith("en")) ||
      tracks[0];

    if (!track?.baseUrl) {
      sendResponse({
        error: "This video doesn't have captions — analysis unavailable.",
      });
      return;
    }

    sendResponse({
      videoUrl: window.location.href,
      videoTitle: details?.title ?? document.title,
      channel: details?.author ?? "",
      transcriptUrl: track.baseUrl,
    });
  });
  ```

- [ ] **Step 2: Reload the extension and verify the content script loads on YouTube**

  1. Go to `chrome://extensions` → click the reload icon on Groce-Bud
  2. Navigate to any YouTube video (e.g., `https://www.youtube.com/watch?v=3AKt1R1aDnY`)
  3. Open DevTools → Console → type: `window.ytInitialPlayerResponse?.videoDetails?.title`
  4. Confirm it prints the video title — YouTube has set the global variable

- [ ] **Step 3: Commit**

  ```bash
  git add extension/content.js
  git commit -m "feat: add content script for youtube video metadata"
  ```

---

### Task 5: Write the popup HTML and CSS

**Files:**
- Create: `extension/popup.css`
- Create: `extension/popup.html`

- [ ] **Step 1: Write popup.css**

  Create `extension/popup.css`:

  ```css
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { width: 360px; padding: 16px; font-family: -apple-system, BlinkMacSystemFont, sans-serif; background: #fff; }
  h2 { font-size: 18px; font-weight: 700; color: #111; margin-bottom: 14px; }
  button {
    width: 100%; padding: 10px 14px; border: none; border-radius: 8px;
    font-size: 14px; font-weight: 600; cursor: pointer; transition: opacity 0.15s;
  }
  button:disabled { opacity: 0.5; cursor: default; }
  #analyzeBtn { background: #16a34a; color: #fff; }
  #saveBtn { background: #1d4ed8; color: #fff; margin-top: 10px; display: none; }
  #status { margin-top: 10px; font-size: 13px; color: #6b7280; min-height: 18px; }
  #error { margin-top: 8px; font-size: 13px; color: #dc2626; display: none; }
  #preview { display: none; margin-top: 14px; border-top: 1px solid #e5e7eb; padding-top: 12px; }
  #recipeTitle { font-size: 15px; font-weight: 700; margin-bottom: 10px; color: #111; }
  .category-label {
    font-size: 10px; font-weight: 700; letter-spacing: 0.08em;
    text-transform: uppercase; color: #9ca3af; margin-top: 10px; margin-bottom: 4px;
  }
  .ingredient-item { font-size: 13px; color: #374151; padding: 2px 0; }
  ```

- [ ] **Step 2: Write popup.html**

  Create `extension/popup.html`:

  ```html
  <!DOCTYPE html>
  <html lang="en">
    <head>
      <meta charset="UTF-8" />
      <link rel="stylesheet" href="popup.css" />
    </head>
    <body>
      <h2>Groce-Bud</h2>
      <button id="analyzeBtn">Analyze Video</button>
      <div id="error"></div>
      <div id="status"></div>
      <div id="preview">
        <div id="recipeTitle"></div>
        <div id="ingredientsList"></div>
        <button id="saveBtn">Save to Groce-Bud</button>
      </div>
      <script src="utils.js"></script>
      <script src="popup.js"></script>
    </body>
  </html>
  ```

- [ ] **Step 3: Commit**

  ```bash
  git add extension/popup.css extension/popup.html
  git commit -m "feat: add popup html layout and css"
  ```

---

### Task 6: Write popup.js and configure API constants

**Files:**
- Create: `extension/popup.js`

- [ ] **Step 1: Write popup.js**

  Create `extension/popup.js`. The project ref (`zykuimkpjqkldxqacdwm`, from Phase 1 — see `2026-06-10-groce-bud-supabase.md`) is already filled in below. Replace `YOUR_SECRET` with the `GROCE_BUD_SECRET` value you set in Phase 1 Task 8:

  ```javascript
  const EDGE_FUNCTION_BASE =
    "https://zykuimkpjqkldxqacdwm.supabase.co/functions/v1";
  const GROCE_BUD_SECRET = "YOUR_SECRET";

  let currentRecipe = null;
  let currentVideoData = null;

  function showError(msg) {
    const el = document.getElementById("error");
    el.textContent = msg;
    el.style.display = "block";
  }

  function clearError() {
    const el = document.getElementById("error");
    el.style.display = "none";
    el.textContent = "";
  }

  function setStatus(msg) {
    document.getElementById("status").textContent = msg;
  }

  function renderPreview(recipe) {
    document.getElementById("recipeTitle").textContent = recipe.title;

    const container = document.getElementById("ingredientsList");
    container.innerHTML = "";

    const grouped = groupIngredientsByCategory(recipe.ingredients);

    CATEGORIES.forEach((cat) => {
      if (grouped[cat].length === 0) return;

      const label = document.createElement("div");
      label.className = "category-label";
      label.textContent = cat;
      container.appendChild(label);

      grouped[cat].forEach((ing) => {
        const item = document.createElement("div");
        item.className = "ingredient-item";
        item.textContent = formatIngredient(ing);
        container.appendChild(item);
      });
    });

    document.getElementById("preview").style.display = "block";
    document.getElementById("saveBtn").style.display = "block";
  }

  async function fetchTranscript(transcriptUrl) {
    const res = await fetch(transcriptUrl + "&fmt=json3");
    if (!res.ok) throw new Error(`Transcript fetch failed: ${res.status}`);
    return parseTranscriptJson(await res.json());
  }

  async function analyzeVideo() {
    const btn = document.getElementById("analyzeBtn");
    btn.disabled = true;
    clearError();
    document.getElementById("preview").style.display = "none";
    document.getElementById("saveBtn").style.display = "none";
    setStatus("Reading video data...");

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    let videoData;
    try {
      videoData = await new Promise((resolve, reject) => {
        chrome.tabs.sendMessage(tab.id, { type: "GET_VIDEO_DATA" }, (res) => {
          if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message));
          else resolve(res);
        });
      });
    } catch {
      showError("Could not connect to the page. Try refreshing the YouTube video.");
      btn.disabled = false;
      setStatus("");
      return;
    }

    if (videoData?.error) {
      showError(videoData.error);
      btn.disabled = false;
      setStatus("");
      return;
    }

    currentVideoData = videoData;
    setStatus("Fetching transcript...");

    let transcript;
    try {
      transcript = await fetchTranscript(videoData.transcriptUrl);
    } catch {
      showError("Failed to fetch transcript. The video may not have captions.");
      btn.disabled = false;
      setStatus("");
      return;
    }

    setStatus("Analyzing with AI (this takes ~10 seconds)...");

    try {
      const res = await fetch(`${EDGE_FUNCTION_BASE}/analyze`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-groce-bud-secret": GROCE_BUD_SECRET,
        },
        body: JSON.stringify({
          transcript,
          videoUrl: videoData.videoUrl,
          videoTitle: videoData.videoTitle,
          channel: videoData.channel,
        }),
      });
      if (!res.ok) throw new Error(`API error ${res.status}`);
      currentRecipe = await res.json();
    } catch {
      showError("Failed to analyze the video. Please try again.");
      btn.disabled = false;
      setStatus("");
      return;
    }

    setStatus("");
    btn.disabled = false;
    renderPreview(currentRecipe);
  }

  async function saveRecipe() {
    const btn = document.getElementById("saveBtn");
    btn.disabled = true;
    clearError();
    setStatus("Saving...");

    try {
      const res = await fetch(`${EDGE_FUNCTION_BASE}/save`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-groce-bud-secret": GROCE_BUD_SECRET,
        },
        body: JSON.stringify({
          recipe: currentRecipe,
          videoUrl: currentVideoData.videoUrl,
          videoTitle: currentVideoData.videoTitle,
          channel: currentVideoData.channel,
        }),
      });
      if (!res.ok) throw new Error(`API error ${res.status}`);
      setStatus("Saved! Open Groce-Bud on your phone to view.");
      btn.style.display = "none";
    } catch {
      showError("Failed to save. Please try again.");
      btn.disabled = false;
      setStatus("");
    }
  }

  document.getElementById("analyzeBtn").addEventListener("click", analyzeVideo);
  document.getElementById("saveBtn").addEventListener("click", saveRecipe);
  ```

- [ ] **Step 2: Commit**

  ```bash
  git add extension/popup.js
  git commit -m "feat: add popup orchestration logic"
  ```

---

### Task 7: Manual end-to-end test

**Files:** None — verification only.

- [ ] **Step 1: Reload the extension**

  Go to `chrome://extensions` → Groce-Bud → click the reload icon.

- [ ] **Step 2: Navigate to a YouTube cooking video with captions**

  Try: search "pasta carbonara recipe" on YouTube. Pick any video that has a CC badge.

- [ ] **Step 3: Click the Groce-Bud extension icon**

  The popup should open showing the "Analyze Video" button.

- [ ] **Step 4: Click "Analyze Video" and wait**

  - Status cycles through "Reading video data...", "Fetching transcript...", "Analyzing with AI..."
  - After ~10 seconds the recipe preview should appear with a categorized ingredient list

- [ ] **Step 5: Review the preview**

  Check that:
  - The recipe title makes sense for the video
  - Ingredients are grouped by category (produce, dairy, etc.)
  - Quantities and units look reasonable

- [ ] **Step 6: Click "Save to Groce-Bud"**

  Status should show "Saved! Open Groce-Bud on your phone to view."

- [ ] **Step 7: Verify the save in Supabase**

  Go to your Supabase dashboard → Table Editor → `recipes`. Confirm the new row is present with the correct title and source URL.

- [ ] **Step 8: Test the no-captions error case**

  Find a YouTube video without captions (older videos, some foreign-language content). Click Analyze. Confirm the error message "This video doesn't have captions — analysis unavailable." appears.

- [ ] **Step 9: Commit**

  ```bash
  git commit --allow-empty -m "chore: chrome extension phase complete — manually tested end-to-end"
  ```
