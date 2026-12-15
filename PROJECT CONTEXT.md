# Meadow: project context

A record of the conversation that built Meadow, so work can pick up without the original chat. Paths are relative to the `Meadow` folder.

## 1. What was asked for, in order

1. **Original request:** a custom PrairieLearn/PrairieTest-like **Windows application** where I can load questions and be tested on them. Requirements:
   - Two modes per question, set by the question: **Save & Grade**, or **Save only**.
   - Three question types: **MCQ**, **Type in box**, and **Coding** (a main file for testing plus an "implement" file/folder). Later also **dropdowns** and **click-and-drag** (see section 10).
   - The ability to load in **notes** and similar files.
   - Reference screenshot: a PrairieLearn Java question ("Question 2", k largest values with a priority queue). It showed a `Solution.java` editor, a `Main.java` editor ("not graded"), a grey "Correct answer" panel, and a "Submitted answer" card with a "100%" badge, "Score: 37/37 (100%)" and an expandable "Test Results: ✓ [7/7] Medium Test".
2. Add **light and dark mode**, with styling that's nice and close to the screenshot.
3. At the end, send **the format for making these tests**.
4. Give me **a practice test I can upload**.
5. Write **a guide** in the folder on how to format questions, upload images, implement coding questions, and so on.
6. Give me the entire context of the chat (this file).

## 2. What was built

| Item | Where |
|---|---|
| The app (Electron, offline) | `main.js`, `preload.js`, `src/`, `renderer/` |
| Practice test (single file, 13 questions, 60 pts, 75-min timer) | `practice-tests/Practice Test 1 - Data Structures (Java).json` |
| Script that generates the practice test | `practice-tests/build-practice-test.js` (`node build-practice-test.js`) |
| Sample bank (every question type, folder layout) | `samples/Sample Bank/` |
| Step-by-step guide (F1 in the app) | `HOW TO MAKE QUESTIONS.md` |
| Field reference (Shift+F1 in the app) | `QUESTION_FORMAT.md` |
| Overview | `README.md` |
| Launchers | `Install.bat`, `Start Meadow.bat`, `Create Desktop Shortcut.ps1` |

**Run it:** double-click `Start Meadow.bat`, or run `npm start` in the folder. If `node_modules` is ever deleted, run `Install.bat` (`npm install`) first.

**Toolchain on this PC when built:** Node 26.13, npm 11.20, Java/javac 25, Python 3.14. gcc/g++ were not found, so C/C++ questions won't run until one is installed.

**Packages:** `electron` (45.6.1), `monaco-editor` (0.58, loaded through its AMD `min/vs/loader.js`), `marked` (18.4, UMD build), `katex`.

## 3. Features

- **Home:** open a bank folder or `.json` file, create a new bank from the template, open the sample bank, and a recent-banks list. The last bank reopens on launch.
- **Assessment overview:** total score and progress bar, a table grouped by section (Q#, title, type chip, topic, status/score badge, points), Start/Continue, Notes, optional timer, Reload from disk, Show in Explorer, Reset all progress. Banks with load errors show a red box naming the file and the error.
- **Question page** (styled after PrairieLearn):
  - **Part labels**: in a text question with 3+ parts, `labelParts()` in `src/bank.js` puts `**(a)**`, `**(b)**`… in front of any part label that doesn't start with one (`**3a.**` / `**(a)**` / `a)`), after a leading `###` heading. The parts map groups plain lettered parts into one section and `**3a.**`-style parts by number.
  - **Undo / redo** (`renderer/undo.js`): Ctrl+Z / Ctrl+Y (or Ctrl+Shift+Z) for things that aren't text boxes. One shared history: `recordUndo({ label, el, undo, redo })`. Graph points, cross-outs, order parts and passage highlights record snapshots; radio/checkbox groups and dropdowns are recorded automatically from pointerdown/keydown + change. Entries whose element left the page are skipped. While typing in a text, math or code box, that box's own undo runs instead.
  - Blue header ("Question N · title", topic badge, points badge).
  - The prompt in Markdown with KaTeX math, highlighted code blocks, images, audio clips (styled player, optional play limit and speed buttons) and ```` ```graph ```` blocks (renderer/graph.js: 2D/3D graphs, slices, vector fields, saved points).
  - Answer area, then a footer with **Save & Grade** (blue) and **Save only** (grey), or just **Save** for save-only questions, plus an attempt count.
  - Answer parts (renderer/app.js `buildText`): type-in, number, formula, dropdown, choice list (`list`), select-all (`multiple`), drag-into-order (`order`); long labels stack the response under the question. Parts can have their own `points` and `bonus`.
  - Grey **Correct answer** card (collapsible, open by default). Answer panels drop ```` ```graph ```` blocks from part labels unless the graph sets `showInAnswer`.
  - **Submitted answer N** cards: timestamp, score badge, Hide/Show, "Score: x/y (z%)", and Test Results as expandable rows (✓/✗ [pts/max] name, ms, message, output, and expected-vs-actual for output-comparison tests).
  - In submission cards each part's question is an outlined button and its heading a button: they scroll back to that part or section (`jumpToPart`).
  - Sidebar (scrolls on its own, scrollbar fades in on hover): Prev/Next, type, grading mode, best score, submissions, Show hint, Show correct answer, Shuffle choices, All questions, Reset question, a notes list, and for questions with 3+ parts a collapsible **Sections · Parts** map (`partsNav`: section chips with a square per part, grey = not tried, red = wrong, green = right, ★ = bonus; points per section; 4+ parts take a full row).
- **Coding:** one Monaco editor per workspace file that grows with its content, a per-file **Reset file** button, read-only files, a note shown above each file, and a **Run** panel (stdin box, console, exit code and time). Drafts autosave.
- **Notes:** a Notes page (filter, + Add files, + Add folder, remove linked items) and a resizable side panel (Ctrl+B). Markdown, PDF (Chromium viewer), images, HTML, text and code display in the app; everything else opens externally.
- **Themes:** light/dark via the ☾/☀ button, View menu or Ctrl+Shift+L. The default follows Windows, the choice is saved, and Monaco switches between `vs` and `vs-dark`.
- **Shortcuts:** Ctrl+Enter grade, Ctrl+S save only, Ctrl+' run, Alt+←/→ previous/next question, Ctrl+B notes panel, Ctrl+Shift+N notes page, Ctrl+Home overview, Ctrl+O open folder, F5 reload bank, F1 guide, Shift+F1 reference.
- **Progress** is stored in `%APPDATA%\Meadow` (`settings.json` and `progress/<bankId>.json`). The bank id is a hash of the bank's path, so moving a bank starts its progress fresh. The last 30 submissions per question are kept.

## 4. Architecture

```
main.js            Electron main process: window, menus, every IPC handler, submit/reveal/reset logic
preload.js         contextBridge API exposed as window.meadow (contextIsolation + sandbox)
src/bank.js        Loads a folder or .json bank and normalizes questions; publicQuestion() strips answer keys and tests
src/grade.js       Grades MCQ and text answers; builds the "Correct answer" data
src/runner.js      Temp dir, compile, run, timeouts, taskkill, output cap; gradeCode() and runProgram()
src/store.js       Debounced atomic JSON persistence (settings and per-bank progress)
src/graders/       Grader.java, grader.py, grader.js: test helpers copied in automatically at grading time
renderer/index.html, styles.css (light + [data-theme=dark] overrides), markdown.js (marked + KaTeX + heading ids), app.js (all UI)
```

**Grading flow for code with a test harness:**
1. Copy the student's files into a temp folder (only `gradedFiles` if that's set).
2. Copy the files from `tests/` on top. Tests win name clashes, so a provided file such as `Node.java` can be re-supplied.
3. Add the language's grader helper, compile, and run the entry point: Java `Tests` / `Test` / `Grade` / `Tester`, Python `tests.py`, JS `tests.js`, or whatever `tests.entry` names.
4. The helper prints one line per test: `##MEADOW##{"name","points","maxPoints","passed","message","output","ms"}`.
5. The runner parses those lines. Score = earned ÷ max (`totalTestPoints` can set the max).

**Timeouts:**
- Each test defaults to 5 s. After one test times out, later tests get 1.5 s, so a runaway loop doesn't make grading drag on.
- The whole test run gets max(6 × `timeout`, 60) seconds. `timeout` defaults to 10.

**Output-comparison tests:** when `"tests"` is a list, the program runs once per case with `input` on stdin and stdout is compared to `expected`. Match modes are `trim` (default), `exact`, `tokens`, `ignorecase`, `contains` and `regex`. Cases can be `hidden`.

## 5. Question format (short version)

The full details are in `QUESTION_FORMAT.md`; the tutorial is in `HOW TO MAKE QUESTIONS.md`.

- **Bank:** `{ "title", "description", "timeLimitMinutes", "sections": [{ "title", "questions": [...] }] }`, or a flat `"questions": [...]`.
  - In a folder bank, an entry can be just a folder name under `questions/`, read from `info.json` + `question.md`.
  - If nothing is listed, every folder under `questions/` is loaded in name order.
- **Fields every question can use:** `id`, `title`, `type` (`mcq` | `checkbox` | `text` | `essay` | `code`), `prompt` (Markdown + `$math$`), `points`, `topic`, `mode` (`grade` | `save`; the default is `grade` when there's an answer key or tests), `maxAttempts`, `hint`, `explanation`, `reveal` (`button` | `after-submit` | `after-correct` | `never`).
- **mcq:** `choices: [{ text, correct, feedback }]`.
  - One correct choice gives radio buttons; several give "select all".
  - `partialCredit` defaults to true: score = (hits − wrong picks) ÷ number of correct choices.
  - `shuffle` mixes the order.
  - Shorthand: string choices plus `"answer": "B"`.
- **text:** a single box set on the question, or `blanks: [{ label, answers[], numeric, tolerance, regex, caseSensitive, ignoreWhitespace, weight, multiline }]`.
  - Numbers can be typed as `1/3`, `50%` or `2e3`.
- **essay:** a text question with one large box. Use `mode: "save"` plus `referenceAnswer`.
- **code:**
  - `language`, `main` (enables Run), `gradedFiles`, `fileOrder`, `readOnly`, `fileNotes`, `timeout`.
  - Files come from the `workspace/`, `tests/` and `solution/` folders, or inline as `files`, `tests.files` and `solution`.
  - `tests` written as a list means output-comparison tests.
- **Java Grader API:** `test(name, pts[, timeoutMs], () -> {})`, `partial(name, pts, () -> fraction)`, `assertEquals`, `assertTrue` / `assertFalse` / `assertNotNull`, `assertClose`, `assertArrayEquals`, `assertSameElements` (ignores order), `assertThrows`, `assertSourceDoesNotContain(file, banned...)`, `fail`.
- **Python helper:** `@test(name, pts, timeout=)` and `@partial`, `assert_equal`, `assert_same_elements`, `assert_close`, `assert_raises`, `assert_source_does_not_contain`. Import the student's code inside each test.
- **JS helper:** `test(name, pts, fn)`, `partial`, `assertEqual`, `assertSameElements`, `assertClose`, `assertThrows`.
- **Images:** paths are relative to the question folder (folder banks) or to the folder holding the `.json` (single-file banks). Use `<img src="x.png" width="300">` to set a size. An inline question can set `"dir"` for its own base folder.
- **Notes:** the bank's `notes/` folder (or a `notes/` folder next to the `.json`), plus anything added from the Notes page. Added items are linked, not copied.
- **JSON gotcha:** LaTeX needs doubled backslashes (`"$\\log n$"`). The loader retries with lone backslashes escaped, but `\n \t \f \b \r \u` are real JSON escapes, so `\frac`, `\times` and similar must be doubled.

## 6. Sample bank and practice test contents

**Sample Bank — Data Structures** (`samples/Sample Bank`, 9 questions, 37 pts):
- Q1 heap-insert MCQ (shuffled)
- Q2 min-heap select-all, with the `heap.svg` image
- Q3 numeric BST height
- Q4 three-blank number bases
- Q5 k-largest priority queue: Java harness, 37 test points, the screenshot question
- Q6 reverse words (Python harness)
- Q7 FizzBuzz (Java, output-comparison tests)
- Q8 sum of evens (JavaScript, fully inline)
- Q9 hash-collision essay (save only)
- Notes: a heaps Markdown note, a Big-O cheat sheet, `TopK.java`

**Practice Test 1 — Data Structures (Java)** (13 questions, 60 pts):
- Part A (concepts): ArrayList get, BST traversal, hash table select-all, nested loop Big-O, BFS structure
- Part B (short answer): max nodes in a height-4 tree (31), three heap-array blanks, the Java FIFO interface
- Part C (coding):
  - balanced brackets (10)
  - reverse a linked list, with read-only `Node.java` (10)
  - binary search for the first occurrence, with a speed test (8)
  - sum/average, graded by output (5)
- Part D (written): TreeMap vs HashMap essay (save only, 8)

## 7. Testing done

- **Headless grader test:** every coding question in both banks scores 100% with its reference solution and partial or zero credit with the starter code.
- **Error cases:** compile errors are reported; an infinite loop is caught per test and grading still finishes.
- **MCQ and text grading** checked, including partial credit and numeric/fraction answers.
- **Scripted run of the real window:** opened the banks, graded an MCQ, blanks and Java code, toggled dark mode, opened the notes panel and Notes page, saved a save-only answer, confirmed the image loads, and opened the guide and followed an in-page link. No console errors.
- **Caveat:** screenshots taken that way sometimes showed an earlier frame. Results were confirmed by checking the page's elements directly as well.

## 8. Known limitations and ideas

- Student code runs on this PC with only timeouts and an output cap, no sandbox. That's fine for your own banks; be careful with banks from strangers.
- `System.exit` in student Java ends the test run early. Tests that hadn't run get 0, and a warning is shown.
- A Java test that times out leaves its thread spinning until the run ends.
- Installers are built with `electron-builder` (`npm run dist`), but they are not code-signed, so Windows SmartScreen warns on first run.
- Possible next features: exporting results, randomized question variants (parameterized numbers), a question editor UI, and grading C/C++ with a test harness.
- **Dev note:** while building, the Bash tool turned `\\` into `\` even inside quoted heredocs. That corrupted JSON, a regex and the `.bat` files until they were rewritten with a file-writing tool. Write files containing backslashes directly, not through shell heredocs.

## 9. Picking this up in a new chat

Paste in or point to this file, `QUESTION_FORMAT.md` and `HOW TO MAKE QUESTIONS.md`, then describe the change you want. The main code is in `renderer/app.js` (UI), `main.js` (IPC/logic), `src/runner.js` (running and grading code) and `src/bank.js` (format and loading).

## 10. Later additions (Dec 2026)

- **Attempts and timed tests:** `progress/<bankId>-attempts.json` holds `{ practice: { current, list }, test: { current, list } }`. Each attempt has its own progress key (practice: `<bankId>`, `<bankId>-p2`…; test: `<bankId>-test`, `<bankId>-test2`…). Test attempts store `timeLimitMin`, `deadline`, `finished`, `finishedBy` (`you` or `time`). The main process enforces the deadline (`scheduleExpiry` timer, plus `expireIfDue` on get, draft and submit, and on bank load after a restart), grades automatically and sends `test-expired` to the window. IPC: `attempt:new`, `attempt:select`, `test:finish`. Old single test progress is migrated to attempt 1.
- **Modes** (`settings.modes[bankId]` in `%APPDATA%\Meadow\settings.json`): Practice (optional hidden scores + auto-explain) and Test (save only, no hints/notes/answers/AI, `test:finish` grades the last saved answer per question, `test:retake` clears). Test progress is stored as `progress/<bankId>-test.json`.
- **AI tutor** (`src/ai.js`): OpenAI Responses API, default model `gpt-5.4-mini`, instructions limit replies to ~70 words / 3 bullets so they fit the panel (panel also scrolls). Key encrypted with Electron `safeStorage` (Windows DPAPI). The renderer only gets `hasKey`, never any part of the key, and key-like strings are scrubbed from error messages. Explanations are stored on the submission as `sub.ai.messages`.
- **Export** (`src/export.js`): Markdown or JSON with questions, answers, scores, correct answers and AI tutor messages.
- **Math answers** (`src/mathexpr.js`, shared by grader and renderer): own parser (Unicode symbols, implicit multiplication, Greek names, trig/inverse trig, vectors ⟨⟩/ijk, dot/cross, equations). `math: true` blanks are checked by evaluating both sides at random points (equations: equal up to a non-zero multiple; `upToConstant` option). `numeric` keys and student answers may be constant expressions (`8π/3`). Live KaTeX preview under math/number boxes.
- **Calculator** (`src/calcengine.js` engine, UMD so it runs in Node tests and the window; `renderer/calc.js` panel, Ctrl+J / top-bar button). Bank/section/question `calculator`: `advanced` (default) | `basic` | `none`, parsed by `parseCalculator` in bank.js (`q.calculator` only when it differs; bad values go to `bank.errors`). `publicBank.calculator` comes from `calculatorFor(bank)`: an open test attempt keeps the setting it started with (`att.calculator`). The renderer's `calcMode()` = question's override or the bank's; `syncCalc()` runs from `setActiveNav`. Engine: Pratt-style parser (implicit ×, right-assoc ^, unary minus below ^, postfix ! % ² ⁻¹ °, `50+10%` = 55, auto-closes brackets, capital `E` = scientific notation, lowercase `e` = the constant), basic mode rejects anything beyond + − × ÷ % ( ) Ans with a message. Results cleaned to 15 significant digits and shown with 12. State per bank in localStorage `meadow-calc-<bankId>`, panel prefs in `meadow-calc-ui`.
- **Flag for review**: `qp.flagged` (per progress key, so per attempt), IPC `question:flag(bankId, qid, on)`; `summarize` and `questionView` (`state.flagged`, `position.flagged` ids in display order) report it. Renderer: `#flagBtn` in the question header (`renderFlag` / `toggleFlag`), overview flag marks and *Review flagged*, `gotoFlagged`, Alt+F / Alt+Shift+F, and `doFinishTest` warns about flagged questions. Export marks flagged questions. Never affects grading.
- **I don't know**: answer `{ idk: true }`; `gradeAnswer` returns score 0 for it (any type), `question:submit` doesn't overwrite the draft with it, export and AI prompt describe it. Button in `#idkSlot` (renderIdk), only for `mode: grade` questions.
- **Extra time**: `att.allowExtend` (start-card checkbox, default from bank `allowExtend`), `att.extraMin`, `att.extensions[]`, `att.extendUnlocked` (unlocked after the warning). `clockOf` adds `extraMin` to the limit. IPC `test:extend(bankId, minutes, unlock)`.
- **Pause screen**: `renderPauseCover` covers the whole window (inset 0, blur), sets `inert` on `.layout` and `.topbar`, and a capture-phase keydown listener blocks shortcuts (Enter resumes).
- **Code editor**: Monaco themes `meadow-light` / `meadow-dark` (`MONACO_PALETTES` in app.js, same colours as styles.css), switched in `applyTheme`. Editor entries are `{ name, editor, starter, userHeight, fit }`; the grip under each editor sets `userHeight` (double-click = auto-fit). Console colours are CSS variables (`--console-*`) per theme; Run status chip `#runStatus`.
- **Symbols panel** (`renderer/symbols.js`, Σ button / Ctrl+M): Greek, operators, functions, vectors, calculus, relations, sets, super/subscripts. Inserts into the last focused box or code editor.
- `practice-tests/Practice Test 2 - Calc 3 (Multivariable).json`: 10 questions, 36 points, all math features.
- **Test clock** (pausing is per bank: `allowPause`, default false; stored on each test attempt when it starts, older attempts without it keep pausing). Non-pausable attempts never pause and expiry is scheduled when the bank loads, so a test that ran out while Meadow was closed is graded on reopening. Pausable attempts pause when you leave the test and have a Pause button (`test:pause`, `userPaused`; presence does not resume a user pause; `renderPauseCover` hides the questions). Attempts store `usedMs` + `runningSince`; the window reports presence (`test:presence`), a 10 s heartbeat records `lastSeen`, and `recoverClock` stops a clock left running by a crash. Expiry grades automatically and sends `test-expired`.
- **Cross-outs** for multiple choice (stored in the draft as `{selected, crossed}`) and **partial credit** for select-all (`partialCredit`: net / each / none, set on the bank, a section or a question).
- **Logo:** `build/icon.svg` (flat green tile, white hills forming an m, small sun). `npm run icons` (`build/make-icons.js`) renders `icon.png`, `icon@2x.png`, a multi-size `icon.ico` and `renderer/logo.svg`.
- **Custom UI (no default Windows controls):** frameless window with `titleBarStyle: hidden` + `titleBarOverlay` (the dark top bar is the title bar; Windows draws only min/max/close). No Windows menu bar (`Menu.setApplicationMenu(null)`): the **Open bank** and **☰** menus and every keyboard shortcut live in the renderer (`SHORTCUTS` in `app.js`; zoom/fullscreen/devtools/reload go through `win:action`). `renderer/ui.js` has the SVG icon set, floating menus, `askConfirm()` pop-ups (all `confirm()` and `showMessageBox` calls replaced; main no longer asks, the window asks before calling reset/finish), tooltips that replace `title` tooltips, and `fancySelect()` select boxes. `styles.css` was rewritten around light/dark CSS variables with custom checkboxes, radios, inputs, scrollbars and buttons. File open/save dialogs are still the Windows ones.
- **Installers:** `npm run dist` builds `dist/Meadow-Setup-<version>.exe` (NSIS: pick folder, Start-menu + desktop shortcuts, per-user) and `dist/Meadow-Portable-<version>.exe`. `asar` is off so graders, samples and guides stay real files. `electron` moved to devDependencies; `tar` is overridden to 8.x for the build tool. Data stays in `%APPDATA%\Meadow` for both the installed and source versions.
- **Versions and releases:** versions are 0.1.x (`npm version patch`, then `git push --follow-tags`). `.github/workflows/release.yml` builds on a Windows runner (NSIS `Meadow-Setup.exe` + `Meadow-Portable.exe` + `latest.yml`) and a macOS runner (`Meadow-mac-arm64.dmg`, `Meadow-mac-x64.dmg`, ad-hoc signed by `build/after-pack.js`), then one job runs `gh release create` with every file. File names have no version so README links use `releases/latest/download/<file>`.
- **Auto-updater** (`electron-updater`, GitHub provider from `build.publish`): only the installed Windows app updates itself (portable, Mac and source copies report `unsupported` with a reason). `autoDownload=false`: on `update-available` the window asks (not during a running test; the top-bar button waits instead); Download starts `downloadUpdate()` in the background and the top bar shows a progress bar whose tooltip shows the percent, size and speed live; on `update-downloaded` the button becomes **Restart to update** and nothing restarts until you click it (`quitAndInstall(true, true)`), otherwise `autoInstallOnAppQuit` installs on the next close. Checks run 10 s after start and every 6 h (off switch in Settings), and from **☰ › Check for updates…**. The repo must be public (or have public releases) for installed copies to see updates. `MEADOW_UPDATE_FEED` lets a source-folder run test against a local feed.
- **Dropdowns:** a `text` blank with `choices` (or `"type": "dropdown"`) renders as a custom select (`fancySelect`) and is graded like any blank (the answer is the choice text; letters/positions/`correct: true` are mapped when the bank loads). A question made only of dropdowns uses a grid so the menus line up.
- **Click-and-drag** (`type: "drag"`, aliases `order`, `parsons`, `categorize`, `match`, ...; `src/bank.js` `normalizeDrag`, `src/grade.js` `gradeDrag`, `renderer/drag.js`): layouts `list` (reorder), `parsons` (order + distractors: pool and answer list), `buckets` (zones) and `match` (pairs; each slot holds one item, dropping on a full slot swaps). Items are shuffled with a seeded shuffle of the question id (stable, never already solved). Answers: `{order: [ids]}` or `{placed: {item: zone}}`. Grading: ordering = longest common subsequence minus extra items; zones = right minus wrong placements; `partialCredit` `each`/`false` too. Items with the same text are interchangeable. Pointer-event dragging (ghost, insertion line, auto-scroll), click-to-place, and keyboard (Enter, arrows, Delete).
- **Time per question:** the renderer counts once a second while a question is open, the window is focused and the student was active in the last 3 minutes, and sends it with `question:time` (every 15 s, on switching question, on blur and before submitting). Stored as `qp.timeMs` (test attempts have their own progress file, so their own times); each submission stores `timeMs` at that moment. Shown on the question page, the overview's Time column and in exports.
- **Pace:** `q.paceMs` from the question's `minutes` (also `pace`, `targetTime`; `parseMinutes` accepts `2`, `"90s"`, `"1:30"`, `"1h"`), else section/bank `minutesPerQuestion` / `minutesPerPoint`, else the bank's `timeLimitMinutes` minus explicit targets, shared by points. `"pace": false` turns it off; Settings › Show pace hides it. Overall pace = for each question with a target that was worked on, earned (target if answered, else up to the target) minus time spent.
- **Reset test:** `test:reset` throws away the open test attempt (its progress file is deleted with `store.remove`) or, with `{all: true}`, every test attempt. Buttons: "Reset test" in the mode card and action row while an attempt is open, "Clear test history" otherwise.
- **Autosave** (`settings.autoSave`, default off; toggles in Settings, the question footer and the mode card): 4 s after the last change and when leaving a question, the answer is submitted with `{auto: true}` (never graded). An autosave replaces the previous one if that was an ungraded autosave, so submissions don't pile up. Untouched questions are never autosaved.
- **Shuffle** (off by default): section `shuffle`, bank `shuffleQuestions` / `shuffle`, bank `shuffleSections`. `bankLib.orderQuestions(bank, seed)` with seed = bank, mode and attempt (`n` + `startedAt`), so the order is stable within an attempt and new for each attempt. `main.js orderedQuestions()` feeds `publicBank` (index = display position), `questionView` (prev/next, number) and exports.
