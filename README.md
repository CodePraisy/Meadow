# Meadow

[![Latest release](https://img.shields.io/github/v/release/CodePraisy/Meadow?label=download&color=1f7a55)](https://github.com/CodePraisy/Meadow/releases/latest)
[![Build](https://github.com/CodePraisy/Meadow/actions/workflows/release.yml/badge.svg)](https://github.com/CodePraisy/Meadow/actions/workflows/release.yml)

## Download

| Computer | Download |
|---|---|
| **Windows** (recommended) | [**Meadow-Setup.exe**](https://github.com/CodePraisy/Meadow/releases/latest/download/Meadow-Setup.exe): installer, updates itself |
| **Windows, no install** | [Meadow-Portable.exe](https://github.com/CodePraisy/Meadow/releases/latest/download/Meadow-Portable.exe): just run it |
| **Mac, Apple Silicon** (M1 or newer) | [Meadow-mac-arm64.dmg](https://github.com/CodePraisy/Meadow/releases/latest/download/Meadow-mac-arm64.dmg) |
| **Mac, Intel** | [Meadow-mac-x64.dmg](https://github.com/CodePraisy/Meadow/releases/latest/download/Meadow-mac-x64.dmg) |

All versions are on the [Releases page](https://github.com/CodePraisy/Meadow/releases). Windows may show a SmartScreen warning because the app isn't code-signed: click **More info › Run anyway**. On a Mac, drag Meadow to Applications, then right-click it and choose **Open** the first time.

An offline app (Windows and Mac) for practising with your own question banks, in the style of PrairieLearn:

- **Multiple choice / select-all** (cross out choices you have ruled out; partial credit on or off per question, section or test), **type-in boxes** (text, numbers, several blanks), **dropdowns**, **click-and-drag** (put in order, build code from blocks, sort into groups, match pairs; drag with the mouse or click to place) and **coding questions** with an editor for each file, a **Run** button and hidden auto-graded tests (Java, Python, JavaScript; C and C++ if installed)
- **Save & Grade** or **Save only**, set per question, and an optional **Autosave** (off by default)
- **Shuffle** questions within a section, or the sections themselves (off by default; a new order for each attempt)
- **Time per question** is saved with your progress, and **pace**: give questions a target time (or let a time limit share itself out) and Meadow shows whether you are ahead or behind
- Scores, every submission with its test results, the correct answer and explanations
- **Interactive graphs** in any prompt: 2D functions and parametric curves, 3D surfaces with Top / Front / Side slices and Play, vector fields (2D arrows, 3D arrows, optional hover readouts, line integral and flux setups), saved points that stay on their curve
- **Audio clips** in prompts and passages (listening questions like AP Music Theory), with an optional play limit and 0.5×–2× speed
- **Long multi-part questions**: one question can mix type-in, number, formula, dropdown, multiple choice, select-all and drag-into-order parts, each with its own points. A compact **Sections · Parts** map in the sidebar shows every part (grey not tried, red wrong, green right) and jumps to it; in a submission, click a part's question or heading to go back and fix it
- **Bonus (extra credit)**: whole questions or single parts marked `"bonus": true` add to the score but not to the total, so a question or test can go past 100%
- **Reading passages** you can close for more room and bring back, spreading across the window when you zoom out
- **Styled Markdown** everywhere: headings with an accent bar, coloured bullets, quote boxes and rounded tables
- **Notes** (Markdown with math, PDF, images, code) on their own page or in a side panel next to a question
- **Math answers** (Calc 3 ready): formulas, vectors and plane equations are checked by value, so any equivalent form counts. Live preview under the box, and a **Σ symbols panel** (Ctrl+M) with Greek, calculus and vector symbols
- **Practice mode** (hints, answers, optional hidden scores, AI tutor) and **Test mode** (no help, graded only when you finish)
- **Built-in calculator** (Ctrl+J) in a resizable side panel: scientific (default), four-function, or none, set per bank, section or question with `"calculator"`. History, memory, Ans, decimal-to-fraction converter (a/b), degrees/radians, and **Insert into answer**
- **Convert to fraction**: a chip under number and formula boxes turns decimals like 0.75 or 11.733333 into exact fractions (3/4, 176/15)
- **Flag for review** (Alt+F): mark questions you're unsure about, jump between them (Alt+Shift+F), and get a reminder before finishing a test
- **I don't know**: a small separate button under each question for giving up on purpose; it scores 0 points
- **Extra time**: tick *Allow extra time* when a test starts to get an **Extend time** button (unlocking it later works too, with a warning, and the attempt is marked)
- A **code editor** styled to match light and dark mode, with a resizable editor, code size buttons, and a Run console with input and exit status
- **ChatGPT tutor** (optional): short explanations of why an answer is wrong and why the right one is right, plus follow-up questions. Saved with your submissions
- **Export results** (Ctrl+E) to Markdown or JSON, including everything the AI tutor wrote
- **Timed tests and multiple attempts**, like PrairieLearn: pick a time limit when you start a test attempt. By default the clock keeps running like a real exam, even if you leave the test or close Meadow; a bank can set `"allowPause": true` so it pauses when you leave and gets a **Pause** button. Your saved answers are graded automatically when it hits 0. Practice and Test each keep numbered attempts you can go back to
- A clean custom interface in light and dark mode: its own title bar, menus, pop-ups, tooltips and controls instead of the plain Windows ones. All progress is saved on this computer

## Where the answers come from

The bank file you open contains the questions **and** the answer key: `"correct": true` on choices, `answers`/`numeric`/`math` on boxes, and hidden tests plus a `solution` for code. Meadow has no answer knowledge of its own. It grades only against what the file says, and the grading happens in the app's background process, so the key isn't sent to the question screen until you reveal it. A question with no key can only be Saved, not graded.

## ChatGPT tutor: getting an API key

1. Sign in at <https://platform.openai.com/api-keys> (this is the OpenAI **API** site. A ChatGPT Plus subscription doesn't include API credit).
2. Add a payment method or credit under **Settings › Billing** (<https://platform.openai.com/settings/organization/billing>). Explanations with the default `gpt-5.4-mini` model cost a fraction of a cent each.
3. Click **Create new secret key**, give it a name such as "Meadow" and copy it (it starts with `sk-`). OpenAI shows it only once.
4. In Meadow, click the **Settings** button in the top bar (sliders icon, or press **Ctrl+,**), paste the key, click **Save key**, then **Test connection**.

The key is encrypted with your Windows account and never shown in the app again, not even partly. It isn't included in exports, and the question screen never sees it. To change it, paste a new one. To remove it, click **Remove key**. Only the question, your answer and the grading are sent to OpenAI, and only when an explanation is requested in Practice mode (or after a finished test).

## Install

**Easiest:** use a download from the table at the top. The Windows installer lets you choose a folder, adds Start-menu and desktop shortcuts, and can be removed from Windows Settings › Apps.

**Updates:** the installed Windows app checks GitHub for a new version when it starts (and every few hours). It asks before downloading, downloads in the background while you keep working, and only restarts when you click **Restart to update** (or installs by itself the next time you close Meadow). Check by hand with **☰ › Check for updates…**; turn automatic checks off in Settings. The portable and Mac versions don't update themselves: download the new file from the Releases page.

**From the source code** (needs [Node.js](https://nodejs.org)):

1. First time only: double-click **Install.bat** (or run `npm install`).
2. Double-click **Start Meadow.bat** (or run `npm start`). To get a desktop icon, right-click **Create Desktop Shortcut.ps1** and choose *Run with PowerShell*.

**Build it yourself:** `npm run dist` makes the Windows installer and portable exe in `dist/` (`npm run dist:mac` makes the Mac .dmg files, on a Mac). `npm run icons` redraws the icons from `build/icon.svg`.

**Publishing a new version** (versions go 0.1.0, 0.1.1, 0.1.2…): run `npm version patch` and then `git push --follow-tags`. GitHub Actions (`.github/workflows/release.yml`) builds Windows and both Macs and publishes the release with all four downloads; installed copies of Meadow then offer the update.

Your progress, settings and API key are stored in `%APPDATA%\Meadow`, so they carry over between the installed app and the source version, and survive uninstalling.

## Using the app

- **Open bank** (top right) opens a folder or a `.json` file, makes a new bank, opens the sample, or reopens a recent bank.
- The **☰ menu** has everything else: notes, export, symbols, light/dark, zoom, guides, keyboard shortcuts and *About*.
- Hover over any button for a tip. **Esc** closes menus and pop-ups.

Coding questions use the compilers on your PATH (Java needs a JDK; Python needs Python 3). **☰ menu › Compilers & runtimes** shows what was found.

## Files

| Path | What it is |
|---|---|
| `HOW TO MAKE QUESTIONS.md` | Step-by-step guide: formatting, images, coding questions, notes, sharing (**F1** in the app) |
| `QUESTION_FORMAT.md` | Full reference of every field (**Shift+F1**) |
| `practice-tests/` | Ready-to-use practice tests: Data Structures (Java) and Calc 3 (open the `.json` with **Open bank file**) |
| `samples/Sample Bank/` | One of every question type, as a folder bank |
| `src/` | Loader, grader and runner (`src/graders/` holds the test helpers) |
| `renderer/` | The user interface (`ui.js` has the custom menus, pop-ups, tooltips and select boxes; `styles.css` the light/dark design) |
| `build/` | App icon (`icon.svg` is the source; `make-icons.js` makes the PNG and ICO files) |

## Shortcuts

| Key | Action |
|---|---|
| `Ctrl+Enter` | Save & Grade |
| `Ctrl+S` | Save only |
| `Ctrl+Z` / `Ctrl+Y` | Undo / redo: saved graph points, picked choices and dropdowns, crossed-out choices, drag-into-order parts, passage highlights (text and math boxes use their own undo while you type in them) |
| `Ctrl+'` | Run your main program |
| `Alt+←` / `Alt+→` | Previous / next question |
| `Ctrl+B` | Notes side panel |
| `Ctrl+Shift+L` | Light / dark mode |
| `Ctrl+M` | Symbols panel (Greek, calculus, vectors…) |
| `Ctrl+J` | Calculator (when the bank allows one) |
| `Alt+F` / `Alt+Shift+F` | Flag the question for review / next flagged question |
| `Ctrl+E` | Export results (with AI explanations) |
| `Ctrl+,` | Settings: ChatGPT key, model, theme |
| `F5` | Reload the bank after editing files |
