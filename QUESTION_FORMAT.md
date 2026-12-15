# Instructions for an AI: write a Meadow question bank

> **For the person using this file:** give this whole file to ChatGPT, Claude or another AI, then add your topic, notes, slides or an old exam, and say how many questions of each kind you want. In Meadow: **☰ menu › Download AI instructions (.md)** (or **Copy AI instructions**). The friendly, step-by-step guide for people is **HOW TO MAKE QUESTIONS.md**.

---

**You (the AI) are writing a practice test for Meadow**, an offline app that works like PrairieLearn: it shows questions, grades answers and keeps scores. Follow these rules:

1. **Pick the file type by size.** A smaller bank with **no pictures**: output **one JSON file** (a *single-file bank*) in one code block, and tell the user to save it as `Something.json` and open it with **Open bank › Open bank file**. A **large** bank, or one with **images** or multi-file coding questions: make a **folder bank** and deliver it as a **.zip** (Meadow opens .zip banks directly). If you can create files, build the zip yourself; if not, give each file with its path and tell the user to put them in one folder and zip it. Interactive graphs (*Interactive graphs*) need no image files, so a graph-heavy bank can still be one JSON file.
2. The JSON must be **valid**: double quotes, no comments, no trailing commas. **Double every backslash** in LaTeX (`"$\\frac{1}{2}$"`), because `\n`, `\t`, `\f`, `\b`, `\r`, `\u` are JSON escapes.
3. Give every question a unique, short, kebab-case `id`, plus `title`, `points`, `topic`, a **`difficulty`** (`easy`, `medium`, `hard`, `very hard`, or `none` only if it truly doesn't apply) and an `explanation` that teaches the idea, not just the answer. Always set `difficulty`: students use it to pick what to practise and to judge a test. Set the bank's `difficulty` too (the test as a whole).
4. Use the question type that fits the skill (sections 3–7): `mcq` / `checkbox`, `text` (numbers with `numeric`, formulas with `"math": true`), `dropdown`, `drag`, `code`, `essay`, `frq`, and add a `passage` for reading questions.
5. Make answers **auto-gradable** wherever possible, and check every answer key twice: a wrong key is the worst mistake you can make. For coding questions, make sure the `solution` passes every test.
6. Group questions into `sections` (e.g. *Part A: no calculator*) when the user's material has parts. Set `timeLimitMinutes` if the user mentions a time limit. If the user asks for extra credit, use `"bonus": true` on a question or on a single part (it counts past 100%).
7. **Decide on a reference sheet** (see *Reference sheets*): a built-in one if it fits the course, a custom one if the course has its own formula/API sheet (write it inline in the JSON), or none for closed-book tests. Set `referenceInTest` to match the real exam.
8. **Make every question look good and read clearly.** The `title` is specific and in Title Case: *Flux Through a Sphere of Radius 2*, not *Question 10* or *Flux*. In the `prompt`, use Markdown and LaTeX on purpose: put **every** formula, variable and number with units in `$…$`; **bold** the thing being asked and key conditions (*positive* orientation, *exact* value); put given data in a bullet list or a small table; use code blocks for code; break long setups into short paragraphs. Add an interactive graph or an image when a picture helps (curves, surfaces, regions, data), and style choices and explanations the same way. A plain one-line prompt is only fine for a genuinely one-line question.
9. **Style the text with Markdown** (see *Styling text*): `###` step headings in long questions, **bold** for key terms, values and the actual question, bullet lists for given information, numbered lists for steps, `>` for notes, tables for data. A wall of plain text is hard to read; a short single-line prompt needs no headings.
10. Don't invent features that aren't listed here. If the user asks for something Meadow can't do, say so and use the closest option.

The rest of this file is the complete format.

---

## 1. The bank

```json
{
  "title": "Practice Test 1",
  "description": "Shown on the overview page (Markdown).",
  "difficulty": "medium",
  "timeLimitMinutes": 75,
  "allowPause": false,
  "allowExtend": false,
  "calculator": "advanced",
  "sections": [
    { "title": "Part A (no calculator)", "calculator": "none", "questions": [ /* questions */ ] },
    { "title": "Part B", "questions": [ /* questions */ ] }
  ]
}
```

- Use `"questions": [ … ]` instead of `sections` if you don't want parts.
- `difficulty` (**test difficulty**): how hard the test is overall: `"easy"` (green), `"medium"` (yellow), `"hard"` (red), `"very hard"` (purple) or `"none"` (no badge). Shown next to the bank's title. Always set it explicitly.
- `idkShowsAnswer` (default `true`): when a student presses **I don't know** in Practice, Meadow shows the correct answer straight away. Set `false` on the bank, a section or a question to keep the answer hidden. It never shows answers during a test.
- In a **folder bank**, a question entry can be just its folder name — `"questions": ["heap-mcq", "k-largest"]` — and Meadow reads `questions/heap-mcq/info.json`. If `bank.json` lists no questions, every folder under `questions/` is loaded in name order.
- `timeLimitMinutes` (optional) is the suggested time limit when you start a Test attempt (you can change it each time) and the default for the Practice study timer.
- `notes` (optional, folder banks): a folder or list of folders of notes. Defaults to `notes/`.
- `allowPause` (optional, default `false`): `false` = in Test mode the clock keeps running like a real exam, even if you leave the test or close Meadow. `true` = the clock pauses when you leave the test, and there is a **Pause** button that hides the questions until you resume. Also accepted: `pauseEnabled`. While paused the whole window is blurred and locked until **Resume** (or Enter).
- `allowExtend` (optional, default `false`): whether **Allow extra time (Extend button)** starts ticked when a timed test attempt starts. With it on, **Extend time** adds minutes during the test. With it off, Extend time can still be unlocked after a warning, and the attempt is marked *extra time unlocked during the test*. Also accepted: `allowExtraTime`.
- `calculator` (optional, default `"advanced"`): the calculator panel (Ctrl+J). `"advanced"` / `"scientific"` = scientific (powers, roots, logs, trig and inverse trig in degrees or radians, factorials, `|x|`, π, e, E notation, fractions); `"basic"` / `"four-function"` = + − × ÷, %, decimals, negatives, brackets; `"none"` = no calculator. Put it on a **section** or a **question** to change it just there (question wins over section, section over bank). A test attempt keeps the setting it started with.
- **Shuffle** (optional, off by default): `"shuffle": true` on a section shows its questions in random order; `"shuffleQuestions": true` on the bank does that for every section (a section can opt out with `"shuffle": false`); `"shuffleSections": true` on the bank shuffles the order of the sections. A new order is picked for each attempt and kept while you work.
- **Reference sheets** (optional): see *Reference sheets* below.
- **Pace** (optional): `minutesPerQuestion` (same target for every question) or `minutesPerPoint` (target = points × this), on the bank or on a section. A question's own `minutes` wins. With `timeLimitMinutes`, questions that have no target share the rest of the limit by points. `"pace": false` turns pace off.

### Reference sheets (cheat sheets)

A reference sheet is what students get on the real exam: an API list or a formula sheet. Meadow shows it as a **Quick Reference card** under each question, with a tab per `##` heading; students can fold it or pop it out. In Practice mode it only offers sheets that fit the question. **You decide** whether the bank uses one, and which:

| Choice | Bank fields | Use when |
|---|---|---|
| **Built-in sheet** | `"referenceSheet": "Java DSA"` (or `"Python DSA"`, `"Multivariable"`) | The course matches a built-in sheet: Java or Python data structures, multivariable calculus |
| **Custom sheet** | `"referenceSheet": { "title": "AP Physics Formulas", "content": "## Kinematics\n- v = v₀ + at\n..." }` | The course has its own formula/API sheet, or the user gave you one. `content` is Markdown (or a list of lines); each `##` heading becomes a tab. Use tables, code blocks and `$math$` freely. |
| **None** | `"referenceSheet": "none", "cheatSheets": "none"` | Closed-book tests, or memorisation is the point |

- Built-in sheets: **Java DSA Quick Reference** (ArrayList, arrays, String/StringBuilder, ArrayDeque stacks and queues, PriorityQueue, HashMap/TreeMap/sets, trees, BFS, Big-O tables), **Python DSA Quick Reference** (lists, strings, deque, heapq, dict/Counter/defaultdict, BFS, Big-O), **Multivariable Calculus Reference** (vectors, lines and planes, partials and gradients, optimization and Lagrange, multiple integrals and coordinate changes, line/surface integrals, Green, Stokes, divergence).
- With no `referenceSheet`, coding questions show the built-in sheet for their language automatically.
- `"referenceInTest": true` keeps the sheet available **during tests** (only that sheet). Set it when the real exam allows a reference sheet; otherwise notes are hidden during tests.
- `"cheatSheets"`: which built-in sheets appear on the Notes page: `"all"` (default), `"none"`, or a list like `["Java DSA"]`.
- Only include what the real sheet would have: a reference sheet that gives away answers ruins the practice.
- In a folder bank, a custom sheet can also be a Markdown file in `notes/`, named in `referenceSheet` by its file name.

## 2. Fields every question can use

| Field | Meaning |
|---|---|
| `id` | Unique id (inline questions). Folder questions use the folder name. **Changing it resets progress.** |
| `title` | Shown in the list and question header |
| `type` | `mcq`, `checkbox`, `text`, `dropdown`, `essay`, `drag` (also `order`, `categorize`, `match`) or `code` (see below) |
| `prompt` | The question, in **Markdown** with LaTeX math (`$x^2$`, `$$\sum_i i$$`). In a folder you can put it in `question.md` instead. |
| `points` | Points the question is worth (default 1; coding default 10) |
| `bonus` | `true` makes it a **bonus (extra-credit) question**: points earned add to the test score, but its points are not part of the total, so a test can score past 100%. Shown with a ★ Bonus badge. |
| `topic` | Short label shown in the list |
| `difficulty` | **Question difficulty**: `"easy"`, `"medium"`, `"hard"` or `"very hard"` (a green, yellow, red or purple badge on the question and in the list), or `"none"` for no badge. **Always set it explicitly**; use `"none"` only when difficulty truly doesn't apply. |
| `idkShowsAnswer` | `false` stops **I don't know** from showing the answer for this question (default `true`) |
| `mode` | `"grade"` → **Save & Grade** + **Save only** buttons. `"save"` → only **Save** (not auto-graded). Default: `grade` if the question has an answer key or tests, otherwise `save`. |
| `maxAttempts` | Limit graded attempts (default unlimited) |
| `calculator` | `"advanced"`, `"basic"` or `"none"` for this question only (default: the section's or bank's). |
| `minutes` | Pace target: how long the question should take (`2`, `"90s"`, `"1:30"`; a bare number is minutes). Meadow shows whether the student is ahead or behind. |
| `hint` | Markdown shown when the student clicks **Show hint** |
| `explanation` | Markdown shown in the **Correct answer** panel (or `explanation.md`) |
| `reveal` | When the correct answer can be shown: `button` (default: after a submission, via a button), `after-submit`, `after-correct`, `never`. It's always shown after a 100% score or once attempts run out. |

> **LaTeX inside JSON:** backslashes must be doubled — `"$O(\\log n)$"`. (Meadow forgives a single `\log`, but `\n`, `\t`, `\f`, `\b`, `\r` and `\u` are real JSON escapes, so write `\\frac`, `\\times`, `\\beta` and similar.) Or keep math-heavy prompts in a `question.md` file, where no escaping is needed.

### Styling text

Prompts, part labels, passages, choices, hints and explanations are Markdown. Meadow styles each piece:

| Write | Shows as | Use it for |
|---|---|---|
| `## Title` | Large heading with a line under it | The scenario or passage title in a long prompt |
| `### 1 · Step name` | Heading with an accent bar | Each step of a multi-part question, each section of an explanation |
| `#### Label` | Small all-caps label | Minor labels such as *Given* or *Data* |
| `**text**` | Bold | Key terms, important values, and the exact thing being asked |
| `*text*` | Italic | Titles of works, gentle emphasis |
| `- item` | Accent-coloured bullets | Given information, conditions, options to consider |
| `1. item` | Numbered list | Ordered steps or instructions |
| `> note` | Shaded box with an accent bar | Units, assumptions, a quotation, a tip |
| `\| a \| b \|` table | Rounded table, shaded header | Data, measurements, comparisons |
| `---` | Divider | Splitting a long prompt into parts |

Leave a blank line (`\n\n`) before and after headings, lists, quotes and tables.

### Images

Paths are relative to the **question's folder** (folder banks) or to the **folder holding the .json file** (single-file banks):

```markdown
![BST](tree.png)                          <!-- full size -->
<img src="images/tree.png" width="300">   <!-- set the width -->
```

Images work in prompts, choices, labels, hints, explanations and notes. An inline question can also set `"dir": "some/folder"` to pick its own base folder for images.

### Audio

An audio file (`.mp3`, `.wav`, `.ogg`, `.m4a`, `.aac`, `.flac`, `.opus`) written like an image becomes a player, found the same way images are (next to the `.json` file, or in the question's folder). Use it for listening questions (music theory, languages) in prompts, passages, choices, hints and explanations:

```markdown
![Excerpt 1](excerpt1.mp3)               <!-- play, pause and scrub freely -->
![Excerpt 2](excerpt2.mp3 "plays: 2")    <!-- only 2 plays, straight through, like a listening exam -->
![Excerpt 3](excerpt3.mp3 "speed")       <!-- adds 0.5× / 1× / 1.5× / 2× buttons -->
```

The text in `[ ]` is the clip's name on the player. With `"plays: N"` the clip can't be scrubbed, dots show the plays left, and the count lasts while the app is open. Only one clip plays at a time, and leaving the question stops it. Speed buttons are off unless the title says `speed` (they can go with a limit: `"plays: 2, speed"`); the pitch stays the same at every speed. HTML also works: `<audio src="x.mp3" title="Excerpt 1" data-plays="2" data-speed></audio>`.

### Interactive graphs

Put a ```` ```graph ```` code block in any Markdown (prompt, explanation, hint, notes) and Meadow draws an interactive graph that matches light and dark mode. No image files are needed. The block holds JSON:

````markdown
```graph
{
  "title": "Two Curves",
  "functions": ["x^2", { "expr": "sin(x)", "label": "y = sin x", "color": "#f97316" }],
  "points": [{ "x": 0, "y": 0, "label": "O" }],
  "x": [-3, 3], "y": [-2, 5]
}
```
````

| Field | Meaning |
|---|---|
| `functions` | 2D graphs $y = f(x)$: a formula string, or `{ "expr", "label", "color", "domain": [a, b] }` |
| `curves` | Parametric curves: `{ "x": "cos(t)", "y": "sin(t)", "z": "t/4", "t": [0, 12.57] }` (leave out `z` for 2D), optional `label`, `color`. Their name shows the equation, `r(t) = ⟨cos t, sin t⟩`, with the label in front (`C: r(t) = …`); with `showEquations` off only the label shows (or *Curve 1*). |
| `surfaces` | 3D surfaces $z = f(x, y)$: `{ "z": "x^2 - y^2", "x": [-2, 2], "y": [-2, 2] }`, optional `color`, `opacity` |
| `points` | Marked points: `{ "x": 1, "y": 2, "z": 0, "label": "A", "color": "#e11d48" }` (values may be expressions like `"pi/2"`) |
| `x`, `y`, `z` | Visible window, e.g. `"x": [-3, 3]`. **Choose a window that focuses on the important part** (crossings, peaks, the region being asked about). |
| `title` | Shown above the graph (Title Case) |
| `xLabel`, `yLabel`, `zLabel` | Axis names, e.g. `"xLabel": "n", "yLabel": "T(n)"` (default x, y, z) |
| `showEquations` | `false` hides the formulas of functions, curves and fields (names become *Line 1*, *Curve 1*, *Field 1*… unless you give `label`). Use it for "which graph matches…" questions so the graph doesn't give the answer away. Default `true`. |
| `savePoints` | `false` stops students from clicking to save points. Default `true`: they can click to save a point, name it, recolour it, and it is kept. Turn it off when saving points would make the question too easy. Points only go on functions, curves and surfaces, never on a vector field: a graph with only a field has no points at all, and clicking an arrow never saves one. |
| `showInAnswer` | `true` repeats this graph in the *Correct answer* and *Submitted answer* panels. Default `false`: those panels show each part's text without its graphs. |
| `interactive` | 2D only. `true` lets students drag and zoom (the curves and field arrows keep drawing to fill the window as they move). Default `false`: a 2D graph stays on your window, which is right for most questions, vector field graphs included. 3D graphs can always be turned and zoomed. |
| `slice` | 3D graphs with a surface only (without a surface there is no slice: Top, Front and Side just turn the graph). The **Top / Front / Side** buttons show a flat 2D slice at z = c, y = c or x = c, with a slider and a Play button that sweeps the slice between two numbers (the slice graph can be dragged and zoomed, and its lock makes the window follow the slice). Default `true`; `false` makes those buttons just turn the 3D graph to that side. Give `{ "at": 1, "from": -2, "to": 2 }` to choose where the slice starts and where Play goes (per axis: `{ "z": {…}, "x": {…} }`). Students can switch between the two any time. |
| `fields` | Vector fields, drawn as arrows (in 3D, thin 3D arrows): `[{ "x": "-y", "y": "x" }]`, add `"z"` for a 3D field (`"P"`, `"Q"`, `"R"` also work), or `{ "grad": "x^2 + y^2" }` for a gradient field. Arrows are longer where the field is stronger. The arrows always fill the window; a field graph is fixed unless you add `"interactive": true`. Optional per field: `label`, `color`, `density` (arrows per row; students can also pick fewer / some / lots under the graph), `opacity` (3D arrows; they default to see-through when the graph has a curve or surface, and students can switch it). With a field on the graph, `curves` get arrows showing which way they run (for line integrals; `"direction": false` on a curve hides them), and with `hoverVectors` on, pointing at a 2D curve shows t, F and F·r′(t). |
| `hoverVectors` | `true` lets students point at an arrow (2D or 3D) to see F, its length \|F\| and its direction. Off by default (or set `"hover": true` on one field). |
| `fieldView` | 3D only. `true` adds a **Field** button after Side: the gradient of the surface seen from the top, over its level curve, with the slider and Play. Off by default; use it for potential function / gradient questions. |
| `equalAxes` | `true` keeps x and y on the same scale (circles look round) |
| `axes` | 3D only: `false` hides the x, y, z axis lines drawn through the origin |
| `height` | Height in pixels (default 340 for 2D, 440 for 3D) |

**Vector field templates.** Line integral (2D): the curve gets direction arrows, and hovering it shows t, F and F·r′(t):

```graph
{ "title": "F = ⟨−y, x⟩ on the Unit Circle", "fields": [{ "x": "-y", "y": "x" }], "curves": [{ "x": "cos(t)", "y": "sin(t)", "t": [0, 6.2832], "label": "C" }], "hoverVectors": true, "x": [-2, 2], "y": [-2, 2], "equalAxes": true }
```

Flux (3D): a surface with the field passing through it (the arrows are see-through so the surface stays visible):

```graph
{ "title": "F = ⟨x, y, z⟩ Through z = 4 − x² − y²", "surfaces": [{ "z": "4 - x^2 - y^2", "x": [-2, 2], "y": [-2, 2], "opacity": 0.75 }], "fields": [{ "x": "x", "y": "y", "z": "z" }], "hoverVectors": true, "z": [0, 4] }
```

Formulas use the same syntax as math answers (`x^2`, `sqrt(x)`, `sin(x)`, `e^x`, `pi`). Hovering shows a point's coordinates, snaps to places where two 2D graphs cross or a graph crosses an axis, and settles very lightly on exact x values (whole numbers, halves, quarters, common fractions, π/6, π/4…), shown as fractions. Students can also type a point: give x and y follows the chosen curve, give y and x is found on it. Saved points say which line they are on, and their numbers can be changed (the point stays on its line). A 2D graph that doesn't move only takes points inside its window. In 3D, zooming shows more or less of the surface (a lock button makes it move the camera instead), and a quick click saves a point while holding and dragging turns the graph. A graph is 3D when it has `surfaces`, a curve or point with `z`, or `"3d": true`. Inside a JSON string, write the block with `\n` line breaks: `"prompt": "Where do they cross?\n\n```graph\n{ \"functions\": [\"x^2\", \"2*x\"] }\n```"`.

### Reading passages (any question type)

| Field | Meaning |
|---|---|
| `passage` | Markdown text (or a list of lines, or a file name ending in .md) shown beside the question, SAT style. On a section, shared by all its questions. |
| `passageFile` | A file with the passage, relative to the question folder (or the bank for a section). A `passage.md` in a question folder is used automatically. |
| `passageTitle` | Heading above the passage, e.g. `"Text 1"`. Students can close the passage with × and bring it back with *Show passage*. |
| `passageLineNumbers` | `true` to number each line (every 5th shown). Write one line of the passage per line. |

### Free response (`"type": "frq"`)

| Field | Meaning |
|---|---|
| `parts` | List of parts, lettered (a), (b)… Each: `prompt` (Markdown), `rubric` / `scoringGuidelines` (strings worth 1 point, or `{ "text", "points" }`), optional `points`, `sample`, `label`, `rows`. |
| `points` | Optional; defaults to the sum of the parts. |

FRQs are never auto-graded: after saving, the student (or a teacher) ticks the scoring points earned and saves the score.

### Images in light and dark mode

Meadow never adds a background to images, so **transparent backgrounds work everywhere** (prompts, choices, labels, FRQ parts, passages, notes). Pick the simplest option that is readable in both themes:

1. **One transparent image, colours that read on both themes** (best, often enough). Use mid-tone colours (blue `#3b82f6`, orange `#f59e0b`, green `#10b981`, red `#ef4444`) on a transparent background. Avoid pure black or pure white lines and text. Many graphs and diagrams need nothing more.
2. **A light/dark pair**, only when one image can't read well on both (for example black axes and labels). Reference the light file once (`![graph](graph.png)`); put `graph.dark.png` next to it and dark mode shows it instead. Works for png, jpg, gif, svg, webp.
3. **Photos and screenshots**: just use them as they are; no dark version needed.

If an image must have a solid background, use Meadow's exact colours so it blends in instead of showing as a box:

| Theme | Card (behind question images) | Page | Text |
|---|---|---|---|
| Light | `#ffffff` | `#f4f6fa` | `#0f172a` |
| Dark | `#111827` | `#0b1120` | `#e5e9f0` |

For plots: matplotlib `savefig(..., transparent=True)`; for a dark version use light-coloured axes, ticks and labels (e.g. `#e5e9f0`), not a grey `dark_background` face. In SVG, set `fill`/`stroke` colours explicitly and leave the background empty.

## 3. Multiple choice — `mcq` / `checkbox`

```json
{
  "id": "heap-insert",
  "title": "Heap insertion cost",
  "type": "mcq",
  "points": 2,
  "prompt": "Worst-case time to insert into a binary heap of $n$ elements?",
  "shuffle": true,
  "choices": [
    { "text": "$O(1)$" },
    { "text": "$O(\\log n)$", "correct": true, "feedback": "Percolate up the height of the tree." },
    { "text": "$O(n)$" }
  ]
}
```

- **One** correct choice → radio buttons. **Several** correct choices (or `"type": "checkbox"`, or `"multiple": true`) → "select all that apply".
- `partialCredit` (select-all only). Put it on a question, on a section (`"sections": [{ "title", "partialCredit", "questions" }]`) or at the top of the bank to set it for every select-all question. A question's own setting wins over its section, which wins over the bank. Values:
  - `true` or `"net"` (**default**): (correct picks − wrong picks) ÷ number of correct choices, never below 0.
  - `"each"`: every choice is one decision. Ticking a correct choice or leaving a wrong one blank each earns an equal share (PrairieLearn's "every decision counts").
  - `false`: all or nothing.

  The question shows which rule applies next to "Select all that apply" (hover it for details).
- `feedback` is shown after grading for each choice the student picked.
- Shorthand: `"choices": ["A text", "B text"], "answer": "B"` (a letter, a 0-based index, or the choice text; use a list for several).

## 4. Type-in — `text`

One box:

```json
{ "type": "text", "prompt": "Minimum height of a BST with 15 nodes?", "label": "Height =", "numeric": 3 }
```

Several boxes (`blanks`), each scored separately (`weight` default 1):

```json
{
  "type": "text",
  "prompt": "Fill in each blank.",
  "blanks": [
    { "label": "$13_{10}$ in binary:", "answers": ["1101", "0b1101"], "ignoreWhitespace": true },
    { "label": "`0xFF` in decimal:", "numeric": 255 },
    { "label": "3.14159 to 2 dp:", "numeric": { "value": 3.14, "tolerance": 0.005 } },
    { "label": "A Java keyword:", "regex": "public|private|protected", "weight": 2 }
  ]
}
```

| Blank field | Meaning |
|---|---|
| `answers` | Accepted answers (text). Case-insensitive unless `"caseSensitive": true`; spaces trimmed. |
| `numeric` | Number to compare against. The key may be an expression (`"8pi/3"`, `"sqrt(2)/2"`). Students may type `255`, `2.5e3`, `1/3`, `50%`, `8π/3`, `√2/2`, `e^2`. Non-integers allow 0.01% relative error by default; override with `tolerance` (absolute) or `{ "value", "tolerance", "relative" }`. |
| `math` | `true` (or `"type": "math"`): the answer is a **formula**, checked by value at random points, so any equivalent form counts. Works for expressions (`2*x*y + y*cos(x*y)`), vectors (`<1, 2, 3>`; students may type `⟨1,2,3⟩` or `i + 2j + 3k`) and equations (`z = 2x + 4y - 5`; any rearrangement or non-zero multiple counts). Options: `{ "vars": ["x","y"], "upToConstant": true, "tolerance": 1e-6 }`. `upToConstant` accepts answers that differ by a constant (antiderivatives, potential functions). A `+ C` (or `K`) constant of integration in the student's answer is accepted automatically; set `"upToConstant": true` to accept any added number too. |
| `regex` | A pattern that must match the whole answer |
| `ignoreWhitespace` | Remove all spaces before comparing |
| `label`, `suffix`, `placeholder`, `width` | Display (label is Markdown) |
| `multiline`, `rows` | Use a big text area |
| `display` | What to show in the Correct answer panel instead of the first answer |

### Math answer syntax (`"math": true`)

Write `answer` (and expect students to type) using:

| Write | Means |
|---|---|
| `2xy`, `2*x*y`, `2·x·y` | products (letters next to each other multiply) |
| `x^2`, `x²`, `x**2` | powers |
| `sqrt(x)`, `√x`, `√(x+1)`, `cbrt(x)`, `∛x` | roots |
| `pi`, `π`, `e` | constants |
| `theta`, `θ`, `rho`, `ρ`, `phi`, `φ` … | Greek variables (spelled or symbol) |
| `sin x`, `sin(x)`, `sin^2(x)`, `sin²x`, `sin⁻¹(x)`, `arcsin(x)` | trig (also `sec csc cot`, `sinh cosh tanh`) |
| `ln x`, `log(x)` (base 10), `exp(x)`, `abs(x)`, `|x|` | other functions |
| `<1, 2, 3>`, `⟨1,2,3⟩`, `(1,2,3)`, `i + 2j + 3k`, `î ĵ k̂` | vectors |
| `<1,2,3>·<4,5,6>`, `<1,2,3>×<4,5,6>`, `‖v‖` | dot, cross, length |
| `x₁`, `x_1` | subscripted variables |
| `z = 2x + 3y` | an equation (only one `=`) |

Students can't type `∫`, `∂`, `∑` or `≤`: ask for the final result. Multi-letter variable names must be listed (`"math": { "vars": ["rate"] }`) or `rate` is read as `r·a·t·e`.

### Dropdowns — `dropdown`

A blank with `choices` is shown as a dropdown menu. `answer` is the choice's text, letter (`"A"` = first) or position (`0` = first); or mark the choice with `"correct": true`.

```json
{ "type": "dropdown", "choices": ["O(1)", "O(log n)", "O(n)"], "answer": "O(log n)" }
{ "type": "dropdown", "blanks": [
    { "label": "Push:", "choices": ["O(1)", "O(n)"], "answer": "O(1)" },
    { "label": "Search:", "choices": [{ "text": "O(1)" }, { "text": "O(n)", "correct": true }] } ] }
```

Options are plain text. Dropdown and type-in blanks can be mixed in one `text` question.

**Long multi-part questions.** Any mix of parts can go in one `blanks` list: type-in, `numeric`, `math`, `multiline`, dropdown, a choice list (`"list": true`, one answer shown as (a)(b)(c) options) and select-all (`"multiple": true` with `"answer": [...]`, graded all-or-nothing) and drag-to-order (`"order": [...]` listed in the correct order; students see it shuffled). Labels can hold headings, graphs, images and audio, so a whole investigation can run step by step in one question. When any label is long (a heading, graph or several lines) or a part is a list, every part shows its question first with the response underneath. Give a part `"points": 3` to make it worth more; give it `"bonus": true` to make it **extra credit** (it adds to the score but not to the question's total, so the question can go past 100%); without a question-level `points`, the question is worth the sum of its parts. **Every part must start with a label** (required when a question has 3 or more parts): `**(a)**`, `**(b)**`, `**(c)**` for one set of parts, or `**3a.**`, `**3b.**` for parts grouped into numbered sections. A sidebar map groups the parts by step (`**3a.**`, `**3b.**` → section 3; plain `(a)`, `(b)`, `(c)` → one section) and shows each section's points; put a `### N · Title` heading on each section's first part so the map can show its name. A part left without a label gets the next letter, (a), (b), (c)…, automatically, but write the labels yourself so they match what the prompt and explanation call them.

```json
"blanks": [
  { "label": "### 1 · Setup\n\n**1a.** Find $f'(2)$.", "numeric": true, "answer": "12" },
  { "label": "**1b.** Which test applies?", "list": true, "choices": ["Ratio", "Root", "Comparison"], "answer": "Ratio" },
  { "label": "**1c.** Select every convergent series.", "multiple": true, "choices": ["∑1/n²", "∑1/n", "∑2⁻ⁿ"], "answer": ["∑1/n²", "∑2⁻ⁿ"] },
  { "label": "**1d.** Order the steps.", "order": ["Find the limit", "Compare with 1", "Conclude"] },
  { "label": "**1e.** Explain your reasoning.", "multiline": true }
]
```

## 5. Written answers — `essay` (save only)

```json
{
  "type": "essay",
  "mode": "save",
  "points": 5,
  "prompt": "Explain what a hash collision is.",
  "rows": 8,
  "referenceAnswer": "Markdown shown after the student saves (via Show correct answer)."
}
```

`essay` is just a `text` question with one large box. With no answer key it is saved, not graded.

## 6. Click-and-drag — `drag` (`order`, `categorize`, `match`)

| Kind | Fields | The student... |
|---|---|---|
| Order | `items` (or `order`): in the right order | drags the shuffled items into order |
| Build from blocks | `items` + `distractors` | drags the blocks they need into an answer list, in order |
| Groups | `zones`: `{ "Group": [items] }` or `[{ "label", "items", "capacity" }]`; or `zones: ["A", "B"]` with `items: [{ "text", "zone": "A" }]` | drags each item into its group |
| Match | `pairs`: `[["left", "right"], ...]` or `[{ "left", "right" }]` | drags each right-hand item onto its partner |

- `distractors`: extra items that belong nowhere (should stay in the pool).
- `partialCredit`: default net credit (right places minus wrong places, never below 0; ordering uses the longest run already in order), `"each"` (every item, distractors included), or `false` (all or nothing).
- `poolLabel`: heading over the items still to place (default "Items" / "Blocks").
- An item can be `{ "text", "feedback" }`; the feedback shows after grading.
- Type names that work: `drag`, `order`, `ordering`, `parsons`, `sort`, `rank`, `categorize`, `group`, `match`, `matching`. With no `type`, `pairs` / `zones` / `order` / `distractors` make it a drag question.
- The items are shuffled the same way every time the question is opened, and an ordering question never starts already solved.

## 7. Coding questions — `code`

A coding question has three sets of files:

| Set | Folder (folder bank) | Inline key | Who sees it |
|---|---|---|---|
| **Workspace**: starter files the student edits (e.g. `Solution.java` to implement, `Main.java` to try things) | `workspace/` | `"files": { "Name.java": "…" }` | Student (one editor per file) |
| **Tests**: hidden grader files | `tests/` | `"tests": { "files": { … } }` | Hidden |
| **Solution**: reference answer | `solution/` | `"solution": { … }` | Shown in Correct answer |

```
questions/k-largest/
  info.json
  question.md
  workspace/Solution.java   ← student implements this
  workspace/Main.java       ← student's own test driver (Run button)
  tests/Tests.java          ← hidden tests
  solution/Solution.java    ← optional
```

`info.json`:

```json
{
  "title": "K largest values",
  "type": "code",
  "language": "java",
  "points": 10,
  "main": "Main",
  "gradedFiles": ["Solution.java"],
  "fileOrder": ["Solution.java", "Main.java"],
  "readOnly": [],
  "fileNotes": { "Main.java": "Use this to test your code; it is not graded." },
  "timeout": 10
}
```

| Field | Meaning |
|---|---|
| `language` | `java`, `python`, `javascript`, `c`, `cpp` (inferred from file extensions if left out) |
| `main` | What **Run** executes: a Java class name (`Main`) or a script (`main.py`). Without it there is no Run button. |
| `gradedFiles` | Only these student files are copied in when grading, so a broken `Main.java` can't fail the tests. Default: every workspace file. |
| `fileOrder` | Order of the editors |
| `readOnly` | Files the student can see but not edit (e.g. a provided `Node.java`) |
| `fileNotes` | Markdown shown above a file's editor |
| `timeout` | Seconds per run / per IO test (default 10). The whole test run may take up to 6× this (at least 60 s). |

There are **two ways to grade** a coding question.

### 7a. Test harness (recommended — like the screenshot's "Test Results")

Put a test program in `tests/`. When grading, Meadow copies the student's files and then your test files (tests win on name clashes, so you can re-supply files such as `Node.java`), adds the helper library, compiles, and runs:

- **Java:** class `Tests` (or `Test`, `Grade`, `Tester`, or the only test file with a `main`)
- **Python:** `tests.py`
- **JavaScript:** `tests.js`

Set `"tests": { "entry": "MyTests" }` to choose another entry point.

**Java — `tests/Tests.java`**

```java
import java.util.*;

public class Tests {
    public static void main(String[] args) {
        Grader.test("Small Test", 4, () -> {
            List<Integer> got = new Solution().getLargestKNums(new ArrayList<>(List.of(55, 0, 10, 8)), 2);
            Grader.assertSameElements(List.of(55, 10), got);       // any order
        });

        Grader.test("Large Test", 10, 3000, () -> { /* 3000 ms limit for this test */ });

        Grader.partial("Partial credit", 6, () -> {
            int passed = 0;
            // ... count sub-checks ...
            return passed / 10.0;                                   // fraction 0..1
        });

        Grader.test("No built-in sorting", 4, () ->
            Grader.assertSourceDoesNotContain("Solution.java", "Collections.sort", "Arrays.sort"));
    }
}
```

| `Grader` method | Fails when |
|---|---|
| `test(name, points, () -> {…})` | the block throws (any exception or failed assert). Default 5 s time limit. |
| `test(name, points, timeoutMs, () -> {…})` | …with your own time limit |
| `partial(name, points, () -> fraction)` | awards `points × fraction` |
| `assertEquals(expected, actual[, message])` | `!Objects.equals(expected, actual)` |
| `assertTrue(cond, message)` / `assertFalse` / `assertNotNull` | as named |
| `assertClose(expected, actual, tolerance)` | doubles differ by more than the tolerance |
| `assertArrayEquals(int[] / Object[])` | arrays differ |
| `assertSameElements(expected, actual)` | collections differ ignoring order |
| `assertThrows(Exception.class, () -> {…})` | nothing (or the wrong thing) is thrown |
| `assertSourceDoesNotContain(file, "banned", …)` | the student's file uses a banned call (comments ignored) |
| `fail(message)` | always |

Anything a test prints shows up inside that test's result.

**Python — `tests/tests.py`** (import the student's code *inside* each test, so one error doesn't crash all of them)

```python
from grader import test, partial, assert_equal, assert_same_elements, assert_close, assert_raises

@test("Example", 2)
def _():
    from solution import reverse_words
    assert_equal("blue is sky the", reverse_words("  the sky  is blue "))

@test("Big input", 3, timeout=2)
def _():
    ...
```

**JavaScript — `tests/tests.js`**

```js
const { test, partial, assertEqual, assertSameElements } = require('./grader');
const { sumEvens } = require('./solution');
test('Example', 1, () => assertEqual(6, sumEvens([1, 2, 3, 4])));
```

### 7b. Input/output tests (no test code needed)

Give `"tests"` as a **list**. Meadow runs `main` once per test with `input` on stdin and compares stdout to `expected`:

```json
"tests": [
  { "name": "n = 5", "points": 1, "input": "5", "expected": "1\n2\nFizz\n4\nBuzz" },
  { "name": "hidden case", "points": 2, "input": "1", "expected": "1", "hidden": true }
]
```

| Field | Meaning |
|---|---|
| `match` | `trim` (default: ignores trailing spaces and blank lines at the ends), `exact`, `tokens` (any whitespace), `ignorecase`, `contains`, `regex` |
| `args` | Command-line arguments |
| `hidden` | Hide input and expected output from the student |

C and C++ questions use this mode (they need `gcc` / `g++` on your PATH).

### Requirements

Java questions need a JDK (`javac`); Python questions need Python 3; JavaScript runs on Meadow's built-in Node. **☰ menu › Compilers & runtimes** shows what was found.

## 8. Notes

Anything in a folder bank's `notes/` folder appears on the **Notes** page and in the side panel (**Ctrl+B**) next to each question. You can also **Add files** or **Add folder** from the Notes page for any bank (they are linked, not copied).

Shown inside the app: Markdown (with math and code highlighting), PDF, images, HTML, text and code files. Other files (Word, PowerPoint…) open in their default app.

---

## Checklist before you answer

- [ ] The JSON parses (no comments, no trailing commas, backslashes doubled).
- [ ] Every `id` is unique; every question has `title`, `points`, `topic`, `difficulty`, `explanation`; the bank has a `difficulty`.
- [ ] Titles are specific and in Title Case; prompts use Markdown and LaTeX (bold the ask, math in `$…$`, lists/tables for given data).
- [ ] Graphs focus on the important part (`x`, `y` window); `showEquations: false` where the formula would give the answer away.
- [ ] Small bank without pictures → one `.json`; large or with images → a folder bank as a `.zip`.
- [ ] Every answer key is right; numeric answers have a sensible `tolerance`; formula answers use `"math": true`.
- [ ] Every coding `solution` passes its tests, and the starter code compiles.
- [ ] FRQ parts have `rubric` points that add up to the part's points, plus a `sample`.
- [ ] The mix of question types and the total points match what the user asked for.
