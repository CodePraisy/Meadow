# How to make questions for Meadow

This guide is for **you**, the person making practice tests. It walks through each kind of question with an example you can copy. You don't need to be a programmer: a question bank is a plain text file you can write in Notepad or VS Code.

**Three ways to make a bank**

1. **Let an AI write it (fastest).** On Meadow's home screen, click **Download AI instructions (.md)** in the *Make a bank with AI* box (also in **Open bank** and the **☰ menu**, with **Copy AI instructions** to put it on your clipboard). Give that file to ChatGPT or Claude together with your notes, slides or an old exam, and say what you want ("20 questions on recursion, 2 coding questions, 45 minutes"). Save its answer as a `.json` file and open it. See section 15.
2. **Copy the sample bank.** **Open bank › Open sample bank** has every question type. Its files (in `samples/Sample Bank/`) are good templates: copy one and change the words.
3. **Write it by hand** using the examples in this guide, starting with section 3.

Whichever way you choose, **add a cheat sheet** if your class has a formula sheet or API reference: students practise with the same sheet they'll have on the real exam. Use one of Meadow's built-in sheets, write your own, or use none (section 13).

The exact list of every field is in **QUESTION_FORMAT.md** (**☰ menu › Question format reference**, Shift+F1). That file is written as instructions for an AI, so it is also what you give the AI in option 1.

**Contents**

1. [Start Meadow](#1-start-meadow)
2. [Pick a layout: one file or a folder](#2-pick-a-layout-one-file-or-a-folder)
3. [Your first bank in 5 minutes (single file)](#3-your-first-bank-in-5-minutes-single-file)
4. [Writing prompts: Markdown, code and math](#4-writing-prompts-markdown-code-and-math)
5. [Adding images](#5-adding-images) (and light/dark versions)
6. [Multiple choice and select-all](#6-multiple-choice-and-select-all)
7. [Type-in boxes](#7-type-in-boxes) (and dropdowns)
8. [Click-and-drag questions](#8-click-and-drag-questions)
9. [Reading passages (SAT style)](#9-reading-passages-sat-style)
10. [Save-only (written) questions](#10-save-only-written-questions)
11. [Free response (AP-style FRQ)](#11-free-response-ap-style-frq)
12. [Coding questions, step by step](#12-coding-questions-step-by-step)
13. [Notes and cheat sheets](#13-notes-and-cheat-sheets)
14. [Testing your questions and fixing errors](#14-testing-your-questions-and-fixing-errors)
15. [Sharing a bank, and making one with AI](#15-sharing-a-bank-and-making-one-with-ai)
16. [Pace, pausing, extra time and the calculator](#16-pace-pausing-extra-time-and-the-calculator)
17. [Practice mode, Test mode, the AI tutor and exporting](#17-practice-mode-test-mode-the-ai-tutor-and-exporting)

---

## 1. Start Meadow

If you installed Meadow with **Meadow-Setup.exe**, open it from the Start menu or the desktop icon (the portable **Meadow-Portable.exe** just runs). From the source folder, double-click **Start Meadow.bat** (or run `npm start`); the first time, run **Install.bat** (or `npm install`) to download the parts it needs.

Downloads for Windows (installer or portable) and Mac (Apple Silicon or Intel) are at the top of `README.md` and on the GitHub Releases page. The installed Windows app tells you when a new version is out, downloads it in the background if you say yes (hover the bar in the top bar to see the percent), and restarts only when you click **Restart to update**.

The **Open bank** button (top right) opens banks and recent banks. The **☰** button next to it has everything else: notes, export, symbols, light/dark, zoom, the guides and keyboard shortcuts.

To try things out, choose **Open bank › Open sample bank**. Every question type is in there; its files are in `samples/Sample Bank/` and make good templates.

## 2. Pick a layout: one file or a folder

| | **Single file** (`My Test.json`) | **Folder** (`My Bank/`) |
|---|---|---|
| Open with | **Open bank › Open bank file** | **Open bank › Open bank folder** |
| Best for | Uploading or sharing one file, AI-generated tests | Big coding questions, lots of images, notes |
| Images | Put them next to the `.json` file | Put them in each question's folder |
| Notes | A `notes/` folder next to the `.json` file | `notes/` inside the bank folder |

Both can hold every question type, so you can switch later. **New bank from template** makes a folder bank for you, copied from the sample.

**Which should I use?** A **smaller bank with no pictures** works best as **one `.json` file**: easy to write, easy to send. For a **larger bank**, or one with **images** or multi-file coding questions, use a **folder** and share it as a **`.zip`** (section 15). Interactive graphs (section 4) are drawn by Meadow, not image files, so a bank full of graphs can still be one `.json`.

## 3. Your first bank in 5 minutes (single file)

1. Make a new text file called `Week 3 Quiz.json` (in Notepad, choose *Save as type: All files*, or use VS Code).
2. Paste this in:

```json
{
  "title": "Week 3 Quiz",
  "difficulty": "medium",
  "timeLimitMinutes": 20,
  "allowPause": false,
  "allowExtend": false,
  "calculator": "advanced",
  "questions": [
    {
      "id": "q1",
      "title": "Stack Order",
      "difficulty": "easy",
      "type": "mcq",
      "prompt": "A stack returns items in which order?",
      "choices": [
        { "text": "First in, first out" },
        { "text": "Last in, first out", "correct": true }
      ]
    },
    {
      "id": "q2",
      "title": "Binary",
      "type": "text",
      "prompt": "What is `1010` in binary, written in decimal?",
      "numeric": 10
    },
    {
      "id": "q3",
      "title": "Queue speed",
      "type": "dropdown",
      "prompt": "How long does adding to the back of a queue take?",
      "choices": ["O(1)", "O(log n)", "O(n)"],
      "answer": "O(1)"
    },
    {
      "id": "q4",
      "title": "Stack steps",
      "type": "order",
      "minutes": 2,
      "prompt": "Put the steps of popping a stack in order.",
      "items": ["Check the stack isn't empty", "Read the top item", "Move the top down one", "Return the item"]
    }
  ]
}
```

`"difficulty"` puts a coloured badge on the test and on each question (see *Difficulty* below). That is four kinds of question: multiple choice, a type-in number, a dropdown and a click-and-drag ordering. `"timeLimitMinutes": 20` suggests a 20-minute limit in Test mode, and `"allowPause": false` (the default) means the test clock keeps running once started; set it to `true` to let students pause. `"allowExtend": false` (the default) leaves **Allow extra time** unticked when a test starts. `"calculator": "advanced"` (the default) gives students the scientific calculator; use `"basic"` for a four-function one or `"none"` for no calculator. `"minutes": 2` on the last question is its **pace** target. All of these are explained in section 16.

3. In Meadow: **Open bank › Open bank file**, then pick the file.
4. Edit the file, save it, and press **F5** in Meadow to reload. Your answers are kept.

**JSON rules that catch people out**

- Text goes in `"double quotes"`. Put a comma between items, but **not after the last one**.
- A new line inside text is written `\n`. A quote inside text is written `\"`.
- A backslash is written `\\`, which matters for LaTeX: `"$\\frac{1}{2}$"`.
- Every question needs its own `id`. If you change an `id`, the saved progress for that question goes away.

If a question has a mistake, Meadow still opens the rest and shows a red box naming the file and line.

### Shuffling questions and sections

Questions appear in the order you list them. To mix them up (**off by default**):

```json
{
  "title": "Week 3 Quiz",
  "shuffleSections": true,
  "sections": [
    { "title": "Warm-up", "shuffle": true, "questions": [ ... ] },
    { "title": "Coding", "questions": [ ... ] }
  ]
}
```

- `"shuffle": true` on a **section**: the questions inside that section come in a random order. Other sections keep their order.
- `"shuffleQuestions": true` on the **bank** (or `"shuffle": true` on the bank): every section is shuffled. A section can still say `"shuffle": false` to keep its order.
- `"shuffleSections": true` on the **bank**: the sections themselves come in a random order. The questions in each section stay together.
- In a bank with no sections, `"shuffleQuestions": true` shuffles the whole list.

The order is picked once per **attempt**: it stays the same while you work (and after reloading), and each new practice or test attempt gets a new order. Question numbers follow the order you see. The overview says "shuffled for this attempt".

This is different from `"shuffle": true` on a multiple-choice question, which shuffles its **choices** (section 6).

### Difficulty

There are two difficulties, and you should set both on purpose:

- **Question difficulty**: `"difficulty"` on each question. It shows as a badge on the question's header and in the question list.
- **Test difficulty**: `"difficulty"` at the top of the bank, for the test as a whole. It shows next to the test's title.

Students use them to choose what to practise and to know what they're in for, so give every question one:

| `"difficulty"` | Badge |
|---|---|
| `"easy"` | green **Easy** |
| `"medium"` | yellow **Medium** |
| `"hard"` | red **Hard** |
| `"very hard"` | purple **Very Hard** |
| `"none"` | no badge |

```json
{ "id": "q7", "title": "Flux Through a Sphere", "difficulty": "hard", "type": "text", ... }
```

Leaving it out also shows no badge, but **always choose one explicitly**, even if it's `"none"` (for something like a survey question where difficulty doesn't apply). That way you know every question was thought about.

## 4. Writing prompts: Markdown, code and math

Prompts, choices, labels, hints and explanations are all **Markdown**:

````markdown
**bold**, *italic*, `inline code`, [a link](https://example.com)

- bullet
- list

| Input | Output |
|---|---|
| `[1, 2]` | `3` |

> a quote block

```java
int x = 5;   // fenced code blocks get syntax highlighting
```
````

**Math** uses LaTeX: `$O(n \log n)$` inline, `$$\sum_{i=1}^{n} i$$` on its own line.

### Make questions look good

A well-styled question is quicker to read and harder to misread:

- **Specific titles in Title Case:** *Flux Through a Sphere of Radius 2*, not *Question 10* or *Flux*. The title shows in the header and the question list.
- **Bold what's being asked** and the conditions that matter: "oriented with a **positive** $z$-component", "give the **exact** value".
- **Every formula in LaTeX**, even short ones: `$\vec F = \langle x, y, z \rangle$` instead of `F = <x,y,z>`.
- **Lists or a small table for the given information**, short paragraphs instead of one long one, and a graph or picture when it helps.

**Long prompts:** in a folder bank, put the prompt in a `question.md` file next to `info.json` instead of the `"prompt"` field. You can write it in any Markdown editor, and there's no `\n` or `\\` escaping to worry about.

### Interactive graphs

Meadow can draw a graph you can hover, click and (in 3D) turn and zoom, in either theme, with no image file. Put a `graph` code block in a prompt, explanation, hint or note:

````markdown
```graph
{
  "title": "Where Do They Cross?",
  "functions": ["x^2", "2*x"],
  "x": [-1, 3], "y": [-1, 6]
}
```
````

- **2D**: `"functions"` for $y = f(x)$, `"curves"` for parametric curves `{ "x": "cos(t)", "y": "sin(t)", "t": [0, 6.28] }`, `"points"` for marked points `{ "x": 1, "y": 2, "label": "A" }`.
- **3D**: `"surfaces"` for $z = f(x, y)$ (`{ "z": "x^2 - y^2" }`), or curves and points with a `z`. Students drag to turn it and scroll (or use **+** / **−**) to zoom; x, y and z axes are drawn through the origin.
- **The window:** `"x": [-1, 3]` and `"y": [-1, 6]` choose what's visible. Pick the part that matters. 2D graphs stay put unless you add `"interactive": true`, which lets students drag and zoom (most questions don't need it).
- **Answer panels:** the *Correct answer* and *Submitted answer* panels leave graphs out of each part's text. Add `"showInAnswer": true` to a graph to repeat it there.
- **Reading points:** hovering shows a point's coordinates and snaps to where two graphs cross or a graph crosses an axis. Near a whole number, a half, a quarter or another common fraction (and π/6, π/4…), it settles lightly on that exact value and shows it as a fraction, like $(1/2, 1/4)$; everywhere else it moves freely. Clicking saves the point; students can **name** it, **recolour** it and remove it, and saved points are kept for next time. Students can also **type a point**: pick a curve, type x and y fills itself in (or type y and x is found on the curve). Each saved point says which line it is on (*on y = x²*), and clicking its numbers lets students change x or y while the point stays on that line. On a graph that doesn't move, points can only be added inside the window. Turn saving off with `"savePoints": false` when it would make the question too easy.
- **3D views and slices:** **Top**, **Front** and **Side** show a flat 2D slice of the graph at $z = c$, $y = c$ or $x = c$ (level curves from the top, cross-sections from the front and side). A slider moves the slice between two numbers, and **Play** sweeps it from one to the other at one of three speeds (the swap button goes the other way), so students can watch the shape change. The slice graph can be dragged and zoomed to see lines that leave the window, and its lock button makes the window follow, growing to keep the whole slice in sight. Turn **2D Slice** off and the same buttons just turn the 3D graph to that side. Slices need a surface: a 3D graph with only curves, points or vector fields has no 2D Slice, and the buttons just turn it. Set `"slice": false` to start with that, or `"slice": { "at": 1, "from": -2, "to": 2 }` to choose where it starts and where Play goes. Zooming a 3D graph shows more or less of it; in the turning 3D view the lock button makes zoom move the camera instead. **Reset** puts the angle and zoom back to how the current view (3D, Top, Front or Side) starts; slice and movable 2D graphs reset their window. **Ctrl+R** does the same for the graph under the mouse.
- **Vector fields:** `"fields": [{ "x": "-y", "y": "x" }]` draws arrows (add `"z"` for a 3D field drawn as 3D arrows), or `{ "grad": "x^2 + y^2" }` for a gradient field; longer arrows mean a stronger field, and the dot buttons under the graph show fewer or more arrows. The arrows always fill the window; add `"interactive": true` if students should drag and zoom it. Points can only go on functions, curves and surfaces, not on the field itself. In 3D, the arrows are see-through when the graph also has a curve, and students can switch that with the eye button (`"opacity": 0.5` on a field sets it yourself). `"hoverVectors": true` lets students point at an arrow to read F, its length and its direction (off by default). On a 3D surface, `"fieldView": true` adds a **Field** button showing the gradient over the level curve (for potential function questions; off by default). For **line integrals**, add a curve (`"curves"`): with a field on the graph, arrows on the curve show which way it runs, and with `hoverVectors` on, pointing at the curve shows t, F and F·r′(t) there.
- **Curve names:** a parametric curve shows its equation, like *C: r(t) = ⟨cos t, sin t⟩* (your `label` goes in front). In 3D, the hover dot snaps onto a curve when the pointer is near it.
- **Hiding the formulas:** `"showEquations": false` labels the graphs *Line 1*, *Line 2*, *Curve 1*… instead of showing their equations, for "which graph is which?" questions. Give your own names with `"label"`.
- Formulas use the same syntax as math answers (`x^2`, `sqrt(x)`, `sin(x)`, `e^x`, `pi`). Other options: `"title"`, axis names `"xLabel"` / `"yLabel"` (like `"n"` and `"T(n)"`), `"color"` on any line, `"equalAxes": true`, `"height"`.
- **In a JSON prompt**, write the line breaks as `\n` and the quotes as `\"`: `"prompt": "Where do they cross?\n\n```graph\n{ \"functions\": [\"x^2\", \"2*x\"] }\n```"`. In a folder bank's `question.md` you can write it exactly as shown above.

## 5. Adding images

Images work anywhere Markdown works: prompts, choices, hints, explanations and notes. PNG, JPG, GIF, SVG and WebP are all fine.

### In a folder bank

Put the image **in the question's folder** and refer to it by name:

```
questions/
  bst-delete/
    info.json
    question.md
    tree-before.png      ← here
```

In `question.md` (or the `"prompt"` field):

```markdown
Delete 8 from this tree:

![BST before deleting 8](tree-before.png)
```

### In a single-file bank

Put images **next to the .json file**. A subfolder keeps things tidy:

```
Week 3 Quiz.json
images/
  tree-before.png
```

```json
"prompt": "Delete 8 from this tree:\n\n![BST](images/tree-before.png)"
```

When you share the test, send the `.json` file **and** the `images` folder (zip them together).

### Controlling the size

Markdown images show at full size. To set a width, use an HTML tag:

```html
<img src="tree-before.png" alt="BST" width="350">
```

### Images in answer choices

```json
"choices": [
  { "text": "![](images/tree-a.png)", "correct": true },
  { "text": "![](images/tree-b.png)" }
]
```

### Images from the web

`![logo](https://example.com/pic.png)` works when you're online. Local files are safer for exams.

> The sample bank's **Properties of a min-heap** question shows an image: see `samples/Sample Bank/questions/min-heap-checkbox/`.

> **Tip: light and dark versions of an image.** Name the dark-mode copy `picture.dark.png` and it is used automatically in dark mode.

**Light and dark mode.** Students may use either theme (the sun/moon button in the top bar switches), and an image drawn for one can be hard to see in the other, for example black lines on a transparent background in dark mode. Meadow never changes your images; instead you can give **two versions**:

- `graph.png`: the light-mode version (dark lines on white or transparent).
- `graph.dark.png`: the dark-mode version (light lines), saved **next to it** with `.dark` before the extension.

Write the image once, as usual: `![Velocity graph](graph.png)`. In dark mode Meadow shows `graph.dark.png` instead, and switches back when you change the theme. If there is no `.dark` file, the same image is used in both themes, which is fine for most photos and screenshots. This works for `.png`, `.jpg`, `.gif`, `.svg` and `.webp`, everywhere images can go (prompts, choices, FRQ parts, passages, scoring guidelines, notes). In `bank.json` / `info.json` nothing extra is needed: just reference the light file name.

```
questions/ap-frq/
  info.json          "prompt": "... ![scores list](scores.svg)"
  scores.svg         light mode
  scores.dark.svg    dark mode
```

**You often don't need a dark version at all.** Meadow never puts anything behind an image, so a **transparent** PNG or SVG sits right on the page. Draw with mid-tone colours (blue, orange, green, red) instead of black or white, and one transparent image reads well in both themes. Make a `.dark` copy only when something would be hard to see, such as black axes and labels. Photos and screenshots are fine as they are.

**If an image needs a solid background, use Meadow's own colours** so it blends in instead of showing as a box (like a grey plot background sitting on the dark card):

| Theme | Card (behind question images) | Page | Text |
|---|---|---|---|
| Light | `#ffffff` | `#f4f6fa` | `#0f172a` |
| Dark | `#111827` | `#0b1120` | `#e5e9f0` |

For matplotlib plots, save with `transparent=True`. For a dark version, make the axes, ticks and labels light (`#e5e9f0`) and keep the background transparent, rather than using a grey dark style.

### Audio clips (listening questions)

An audio file written like an image becomes a player: good for music theory, language listening, or a spoken passage. Put the file where you'd put an image (next to the `.json` file, or in the question's folder):

```json
"prompt": "Listen, then name the cadence.\n\n![Excerpt 1](excerpt1.mp3 \"plays: 2\")"
```

- The text in `[ ]` is the name shown on the player.
- Without `"plays: N"` students can play, pause and drag through the clip as much as they like.
- With `"plays: 2"` (any number) the clip plays straight through and can only be started that many times; dots on the player show the plays left.
- Add `"speed"` (or `"plays: 2, speed"`) to show 0.5×, 1×, 1.5× and 2× speed buttons; they're off unless you ask for them, and the pitch doesn't change.
- MP3, WAV, OGG, M4A, AAC, FLAC and Opus all work. Clips also work in passages, choices, hints and explanations.

## 6. Multiple choice and select-all

```json
{
  "id": "bfs-structure",
  "title": "BFS frontier",
  "type": "mcq",
  "points": 2,
  "shuffle": true,
  "prompt": "Which structure holds the frontier in breadth-first search?",
  "choices": [
    { "text": "Queue", "correct": true, "feedback": "FIFO gives level-by-level order." },
    { "text": "Stack", "feedback": "That gives depth-first order." },
    { "text": "Hash set" }
  ],
  "explanation": "Shown in the Correct answer panel."
}
```

- **One** `"correct": true` gives radio buttons. **Two or more** give checkboxes ("select all that apply").
- **Partial credit (select-all)** is a toggle. Choose the rule with `"partialCredit"`:
  - `true` (the default): (right picks − wrong picks) ÷ number of correct choices, never below 0.
  - `"each"`: every choice counts, ticked or not.
  - `false`: all or nothing.

  Set it on one question, on a section, or once at the top of the file for the whole test:

  ```json
  { "title": "Unit 5 test", "partialCredit": false, "sections": [ ... ] }
  ```

  A question's own `partialCredit` overrides its section's, and a section's overrides the file's.
- **Cross-outs (for the person taking the test):** click the struck-out **abc** button on a choice, or right-click the choice, to cross out an option you've ruled out. Click again to undo, or use **↺ Reset cross-outs** to clear them all. Crossing out a ticked choice unticks it, and ticking a crossed-out choice brings it back. Cross-outs are saved with your answer and work in Practice and Test mode. They never affect the score.
- `"shuffle": true` mixes up the order. The student can also click **Shuffle choices**.
- `feedback` appears after grading, under each choice the student picked.

## 7. Type-in boxes

**One box** (put the answer settings on the question):

```json
{ "id": "h", "type": "text", "prompt": "Height of a perfect tree with 15 nodes?", "label": "h =", "numeric": 3 }
```

**Several boxes**: use `blanks`. Each box is scored on its own.

```json
{
  "id": "heap-indices",
  "type": "text",
  "points": 3,
  "prompt": "Heap stored as `[1, 3, 2, 7, 4]` (root at index 0).",
  "blanks": [
    { "label": "Parent of index 4:", "numeric": 1 },
    { "label": "Left child of index 1:", "numeric": 3 },
    { "label": "Name of this kind of heap:", "answers": ["min-heap", "min heap", "minheap"] }
  ]
}
```

How answers are checked:

| You write | Accepts |
|---|---|
| `"answers": ["Queue", "Deque"]` | Either word, any capitalisation, spaces trimmed |
| `"numeric": 255` | `255`, `255.0`, `2.55e2` |
| `"numeric": 0.333, "tolerance": 0.001` | `0.333`, `1/3`, `33.3%` |
| `"regex": "O\\(n\\s*log\\s*n\\)"` | Anything that pattern matches |
| `"caseSensitive": true` | Exact capitalisation only |
| `"ignoreWhitespace": true` | `1 1 0 1` the same as `1101` |
| `"numeric": "8pi"` | `8π`, `8*pi`, `25.1327` |
| `"math": true, "answer": "2*x*y^3 + y*cos(x*y)"` | Any equivalent formula: `2xy³ + y cos(xy)`, `ycos(xy)+2x y^3` |
| `"math": true, "answer": "<-3, 6, -3>"` | `⟨−3, 6, −3⟩`, `-3i + 6j - 3k`, `-3î+6ĵ-3k̂` |
| `"math": true, "answer": "z = 2x + 4y - 5"` | `2x+4y-z=5`, `z - 5 = 2(x-1) + 4(y-2)` |
| `"math": { "upToConstant": true }, "answer": "x^2*y + y^3"` | `x²y + y³ + 7` (any constant) |
| `"math": true, "answer": "x^2*y + y^3"` | `x²y + y³ + C` (a constant of integration `C` or `K` is always fine; plain numbers like `+ 7` need `upToConstant`) |

### Math answers (Calc 3 and similar)

Add `"math": true` to a box and Meadow checks the student's formula by evaluating it against your answer at many random points. Equivalent forms all get full credit, and a wrong formula fails. A ready-made example is `practice-tests/Practice Test 2 - Calc 3 (Multivariable).json`.

```json
{
  "id": "partial-fx", "type": "text", "points": 3,
  "prompt": "Let $f(x,y) = x^2 y^3 + \\sin(xy)$. Find $f_x$.",
  "label": "$f_x =$",
  "math": true,
  "answer": "2*x*y^3 + y*cos(x*y)"
}
```

What both you and the student can type:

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

Students can't type `∫`, `∂`, `∑` or `≤` in a math box. They type the final result. Each math or number box shows a **live preview** of how Meadow read the answer, or a red message if it can't read it, so students can check before submitting. The **Σ** button (or **Ctrl+M**) opens a symbols panel with Greek letters, operators, calculus and vector symbols, super/subscripts and functions. Plain text boxes accept every symbol too, and are compared as text.

Tip: if a variable name has more than one letter (like `rate`), list it so `rate` isn't read as `r·a·t·e`: `"math": { "vars": ["rate"] }`.

### Dropdown menus

A dropdown is a blank where the student picks from a list instead of typing. Give the blank a `choices` list:

```json
{
  "id": "pick-runtime",
  "title": "Pick the running time",
  "type": "dropdown",
  "prompt": "Choose the average-case running time of each operation.",
  "blanks": [
    { "label": "`HashMap.get`:", "choices": ["O(1)", "O(log n)", "O(n)"], "answer": "O(1)" },
    { "label": "`TreeMap.put`:", "choices": ["O(1)", "O(log n)", "O(n)"], "answer": "B" }
  ]
}
```

- `answer` can be the choice's text, its letter (`"B"` = second) or its number (`1` = second, counting from 0). You can also write `{ "text": "O(log n)", "correct": true }` inside `choices`.
- For one dropdown, skip `blanks` and put `choices` and `answer` on the question itself.
- Dropdowns can sit next to normal type-in boxes in the same question: only blanks with `choices` become dropdowns.
- Options are plain text (no `$math$`). Each dropdown is worth an equal share unless you give blanks a `weight`.

### Bonus (extra credit)

Add `"bonus": true` to a whole question to make it a **bonus question**. The points you earn on it add to your test score, but its points aren't part of the total, so a test can go past 100% (for example 23/20 = 115%). Bonus questions and parts show a ★ Bonus badge.

### Long questions with many parts

One question can walk through a whole problem in steps, each part with its own kind of answer. Put the parts in `blanks` and mix freely:

- a type-in box (add `"numeric": true` or `"math": true` for numbers and formulas, `"multiline": true` for a written answer),
- a dropdown (`choices`),
- a list of options to click (`choices` plus `"list": true`),
- a select-all list (`choices` plus `"multiple": true`, with `"answer"` as a list of every correct option),
- boxes to drag into the right order (`"order"`: the items listed in the correct order; Meadow shuffles them).

Each part can be worth its own amount: add `"points": 2` to it. Add `"bonus": true` to a part to make it extra credit (★ Bonus): it adds to the score but not to what the question is out of. If the question has no `points` of its own, it's worth the total of its parts. A part's `label` can have headings, graphs, pictures and audio. **Label every part** at the start of its `label`: `**(a)**`, `**(b)**`, `**(c)**` when there's one set of parts, or `**3a.**`, `**3b.**` when the question has numbered sections (a part with no label gets the next letter, (a), (b), (c)…, automatically). With numbered sections, put a `### 3 · Title` heading on the first part of each: the sidebar's **Sections · Parts** map groups them into section 3, shows its title on hover and each section's points (grey = not tried yet, plain = tried but no points, yellow = some, green = all). Clicking a square or a section number jumps there. When the parts are long, each one shows the question first and the answer box underneath.

## 8. Click-and-drag questions

Students drag items with the mouse, or click an item and then click where it goes. There are four kinds. Use `"type": "drag"` (or the more specific names below); Meadow works out the kind from the fields you give.

**Put in order** (`"type": "order"`): list the items in the **right** order. Meadow shows them shuffled.

```json
{
  "id": "growth",
  "title": "Order the growth rates",
  "type": "order",
  "prompt": "Slowest-growing at the top.",
  "items": ["$O(1)$", "$O(\\log n)$", "$O(n)$", "$O(n^2)$"]
}
```

**Build an answer from blocks** (Parsons problems): an ordering question with `distractors`. Students drag the blocks they need into **Your answer**, in order, and leave the distractors out.

```json
{
  "type": "order",
  "items": ["`int total = 0;`", "`for (int x : arr) {`", "`total += x;`", "`}`", "`return total;`"],
  "distractors": ["`return x;`"]
}
```

**Sort into groups** (`"type": "categorize"`): name each group and list what goes in it.

```json
{
  "type": "categorize",
  "zones": {
    "Linear": ["Array", "Stack", "Queue"],
    "Non-linear": ["Tree", "Graph"]
  },
  "distractors": ["Not a data structure"]
}
```

**Match pairs** (`"type": "match"`): each pair is `[left, right]`. The left side stays put; students drag each right-hand item onto its partner. Add `distractors` for extra right-hand items that match nothing.

```json
{
  "type": "match",
  "pairs": [["Stack", "Undo"], ["Queue", "Printer jobs"]],
  "distractors": ["Sorting a list"]
}
```

**Scoring** (`"partialCredit"`):

- default: each item in its right place earns a share; each item in a wrong place (or a distractor that was used) takes a share away, never below 0. For ordering, one item out of place costs about one share.
- `"each"`: every item is scored on its own, including distractors left out.
- `false`: all or nothing.

Items, group names and pairs can use Markdown, `code` and `$math$`. Students can also use the keyboard: **Enter** picks an item up, **Enter** on a box puts it there, **↑/↓** reorders a list, **Delete** sends an item back.

## 9. Reading passages (SAT style)

Give a question a **passage** and the question opens in two halves, like the digital SAT: the passage on the left, the question and its answer on the right. Any question type works (multiple choice is the usual one).

**One question with its own passage.** In a single-file bank:

```json
{
  "id": "garden-main-idea",
  "type": "mcq",
  "title": "Reading: main idea",
  "passageTitle": "Text 1",
  "passage": "When a vacant lot becomes a community garden, the change is easy to see...\n\nOn hot afternoons, planted ground can be several degrees cooler...",
  "prompt": "Which choice best states the main idea of the passage?",
  "choices": [
    { "text": "City gardens mostly matter because they lower grocery bills." },
    { "text": "Community gardens give cities several benefits beyond the food they grow.", "correct": true },
    { "text": "Most city residents would rather garden than buy vegetables." }
  ]
}
```

In a folder bank, put the passage in a **`passage.md`** file next to the question's `info.json` and Meadow picks it up by itself (see `samples/Sample Bank/questions/sat-reading`). You can also point at a file with `"passage": "passage.md"` or `"passageFile": "texts/garden.md"`.

**Several questions about the same passage (a reading set).** Put the passage on a **section** in `bank.json`; every question in that section shows it:

```json
"sections": [
  {
    "title": "Reading set 1",
    "passageTitle": "Text 1",
    "passageFile": "passages/garden.md",
    "questions": ["garden-main-idea", "garden-word-meaning", "garden-evidence"]
  }
]
```

A question's own `passage` wins over its section's.

**Line numbers.** Add `"passageLineNumbers": true` and write the passage one line per line (as in a poem or an older printed test). Meadow numbers the lines and shows 5, 10, 15… in the margin, so prompts can say *"In line 10, the word…"*.

**What students can do with it:**

- **Zoom out** (Ctrl −) and a passage question spreads across the whole window, so more passage and question fit side by side.
- **Close**: the × in the passage bar hides it so the question gets the full width; *Show passage* brings it back.
- **Resize**: drag the divider between the passage and the question (double-click it to go back to half and half). The passage reaches down to the bottom of the window and scrolls by itself when it is long, so the question stays in view.
- **Highlight**: select text and click **Highlight** (or press **Ctrl+Shift+H**). Pick **yellow, green, blue or pink** from the dots; clicking a dot while text is selected highlights it in that colour, and highlighting over an existing highlight recolours it.
- **Unhighlight part of it**: pick the **⌫ eraser**, select the highlighted words to remove, and only those words lose their highlight. Clicking a highlight removes all of it, and **Clear all** removes every highlight in the passage.
- Highlights are kept for each question, so they are still there when you come back.

The AI tutor is given the passage too, so its explanations can quote it. Passages are Markdown, so **bold**, *italics*, lists and images (section 5) all work.

## 10. Save-only (written) questions

These have no answer key. The student presses **Save**, then can view your reference answer.

```json
{
  "id": "explain-hashing",
  "title": "Explain hashing",
  "type": "essay",
  "mode": "save",
  "points": 5,
  "rows": 8,
  "prompt": "Explain what a hash collision is and two ways to handle one.",
  "referenceAnswer": "**Chaining** keeps a list in each bucket; **open addressing** probes for another slot."
}
```

`"mode": "save"` works on any question type. For example, a coding question with no tests becomes "write it and save it".

**Save & Grade vs. Save only.** Questions with an answer key or tests get both buttons: **Save & Grade** scores the answer, and **Save only** keeps it without using an attempt. On coding questions, a Save & Grade whose code **doesn't compile** shows the errors but doesn't count either, so a typo never costs one of your graded submissions. Only **Save & Grade** counts as a submission (the *Submissions* number beside the question), and a question set to show its answer after you submit waits for a Save & Grade. Questions with `"mode": "save"` or no key get just **Save**.

## 11. Free response (AP-style FRQ)

Like an AP Classroom free-response question: one shared prompt (a scenario, a class, a data set, a picture), then parts **(a)**, **(b)**, **(c)**…, each with its own response box, point value and **scoring guidelines**.

```json
{
  "id": "gradebook-frq",
  "type": "frq",
  "title": "Free response: designing a method",
  "prompt": "A class `GradeBook` stores student scores in an `ArrayList<Integer> scores`.\n\n![The scores list](scores.svg)",
  "parts": [
    {
      "prompt": "Write a method `average()` that returns the mean of `scores` as a `double`.",
      "rubric": [
        "Handles the empty list (returns 0.0)",
        "Adds every score in a loop",
        { "text": "Divides as a `double`, not integer division", "points": 1 }
      ],
      "sample": "```java\npublic double average() { ... }\n```"
    },
    {
      "prompt": "Explain why `average()` should not use integer division.",
      "points": 1,
      "rubric": ["Says integer division drops the fractional part"]
    }
  ]
}
```

- `"type": "frq"` (or just give the question `parts`). Parts are lettered (a), (b), (c) for you; set `"label"` on a part to change it.
- **`rubric`** (also `scoringGuidelines`) is the list of scoring points for that part. A plain string is worth 1 point; use `{ "text", "points" }` for more. A part is worth the sum of its points unless you set `"points"`. The question is worth the sum of its parts unless you set `"points"` on the question.
- **`sample`**: an optional sample response, shown (folded) under the guidelines.
- `"rows"`: how tall a part's box starts (default 7). Boxes **grow as you write**, so long answers never hide inside a scroll bar.

**Pictures, graphs and styling.** The main prompt, every part's prompt, the scoring points and the sample response are all Markdown, so everything from section 4 and section 5 works: **bold**, tables, code blocks, math (`$x^2$`), and images (`![graph](graph.png)` with the image next to `info.json`, SVG graphs included). Add a `passage` (section 9) for a document-based or reading FRQ. For graphs and diagrams, add a dark-mode copy named like `graph.dark.png` so the picture is easy to see in both themes (see *Light and dark mode* in section 5).

**Scoring is done by a person, never automatically.** An FRQ only has a **Save** button. After you save, a **Score this response** card shows each part with your response beside its scoring guidelines. Tick each point the response earns (you, a teacher or a study partner); the card adds up the points, and **Save my score** records it as the question's score (e.g. 4 / 6). Change the ticks and click **Update my score** to re-score. In Test mode the guidelines stay hidden until the test is finished; then you score each FRQ the same way.

See `ap-frq` in the sample bank.

## 12. Coding questions, step by step

A coding question has:

- **workspace/**: the files the student sees and edits. Usually `Solution.java` (what they implement) and `Main.java` (their own testing, run with **Run**).
- **tests/**: hidden tests that grade the answer.
- **solution/**: your answer (optional), shown in the Correct answer panel.

### Step 1: make the folders

```
My Bank/
  bank.json
  questions/
    sum-list/
      info.json
      question.md
      workspace/
        Solution.java
        Main.java
      tests/
        Tests.java
      solution/
        Solution.java
```

Add `"sum-list"` to the `questions` list in `bank.json`.

### Step 2: `info.json`

```json
{
  "title": "Sum a list",
  "type": "code",
  "language": "java",
  "points": 10,
  "main": "Main",
  "gradedFiles": ["Solution.java"],
  "fileOrder": ["Solution.java", "Main.java"],
  "fileNotes": { "Main.java": "Use this to test your code. It is **not graded**." }
}
```

- `main` is what **Run** runs.
- `gradedFiles` means only `Solution.java` is graded, so a messy `Main.java` can't break grading.

### Step 3: `question.md`

```markdown
Implement `sum(List<Integer> nums)` in **Solution.java**. Return the sum of the list, or `0` if it is empty.
```

### Step 4: the starter files (`workspace/`)

`workspace/Solution.java`:

```java
import java.util.*;

public class Solution {
    public int sum(List<Integer> nums) {
        // TODO
        return 0;
    }
}
```

`workspace/Main.java`:

```java
import java.util.*;

public class Main {
    public static void main(String[] args) {
        System.out.println(new Solution().sum(List.of(1, 2, 3)));
    }
}
```

### Step 5: the hidden tests (`tests/Tests.java`)

Meadow adds a helper class called `Grader` automatically. Each `Grader.test(name, points, …)` becomes one line in **Test Results**, like `✓ [4/4] Small Test`.

```java
import java.util.*;

public class Tests {
    public static void main(String[] args) {
        Grader.test("Small Test", 4, () ->
            Grader.assertEquals(6, new Solution().sum(List.of(1, 2, 3))));

        Grader.test("Empty list", 2, () ->
            Grader.assertEquals(0, new Solution().sum(List.of())));

        Grader.test("Large Test", 4, () -> {
            List<Integer> big = new ArrayList<>();
            for (int i = 1; i <= 100000; i++) big.add(1);
            Grader.assertEquals(100000, new Solution().sum(big));
        });
    }
}
```

Useful checks (full list in QUESTION_FORMAT.md):

- `assertEquals(expected, actual, "message")`
- `assertSameElements(expectedList, actualList)` ignores order
- `assertTrue(condition, "message")`
- `assertThrows(IllegalArgumentException.class, () -> …)`
- `assertSourceDoesNotContain("Solution.java", "Collections.sort")` bans a method
- `Grader.test(name, points, 2000, () -> …)` sets a 2-second limit, which catches slow solutions
- `Grader.partial(name, points, () -> fraction)` gives partial credit

If you supply your own copy of a file in `tests/` (for example `Node.java`), it replaces the student's copy when grading. That way a provided class can't be tampered with. Show it read-only with `"readOnly": ["Node.java"]`.

### Step 6: the solution (`solution/Solution.java`)

Your working answer. It's shown after the student scores 100%, runs out of attempts, or clicks **Show correct answer**.

### Step 7: check it

Press **F5** in Meadow and open the question. Paste your solution into the editor and click **Save & Grade**. You should get full marks. Then try the starter code: it should fail most tests.

### Python and JavaScript

They work the same way, with these file names:

| | Student file | Run file (`main`) | Test file | Helper import |
|---|---|---|---|---|
| Python | `solution.py` | `main.py` | `tests/tests.py` | `from grader import test, assert_equal` |
| JavaScript | `solution.js` | `main.js` | `tests/tests.js` | `const { test, assertEqual } = require('./grader')` |

```python
# tests/tests.py
from grader import test, assert_equal

@test("Small Test", 4)
def _():
    from solution import total      # import inside each test
    assert_equal(6, total([1, 2, 3]))
```

### The no-code way: input/output tests

For "read input, print output" programs, skip `tests/` and list the cases in `info.json`. Meadow types `input` into the program and compares what it prints with `expected`:

```json
"tests": [
  { "name": "Example", "points": 2, "input": "3 4", "expected": "7" },
  { "name": "Negatives", "points": 1, "input": "-2 -5", "expected": "-7", "hidden": true }
]
```

### Coding questions in a single-file bank

Put each file's contents in strings instead of folders. The sample bank's **Sum of evens** question and the practice test's coding questions show this:

```json
{
  "id": "sum-list",
  "type": "code",
  "language": "java",
  "main": "Main",
  "gradedFiles": ["Solution.java"],
  "prompt": "Implement `sum`...",
  "files":    { "Solution.java": "public class Solution { ... }", "Main.java": "..." },
  "tests":    { "files": { "Tests.java": "public class Tests { ... }" } },
  "solution": { "Solution.java": "..." }
}
```

Writing Java inside JSON strings by hand is fiddly (every newline is `\n`, every quote is `\"`). Two easier options:

- Write it as a folder bank, which needs no escaping.
- Write a small builder script like `practice-tests/build-practice-test.js`, which keeps the Java readable and writes the JSON for you (`node build-practice-test.js`).

## 13. Notes and cheat sheets

### Cheat sheets: built-in, your own, or none

A cheat sheet is the reference students get on the real exam: a Java API list, a formula sheet. In Meadow it shows as a **Quick Reference card** under the question, with a tab for each topic, that students can fold away or pop out into a movable window. You have three choices:

**1. Use a built-in cheat sheet.** Meadow comes with:

| Built-in sheet | Covers |
|---|---|
| **Java DSA Quick Reference** | ArrayList, arrays, String/StringBuilder, stacks and queues (ArrayDeque), PriorityQueue, HashMap/TreeMap/sets, trees and BFS, Big-O tables |
| **Python DSA Quick Reference** | lists, strings, deque, heapq, dict/Counter/defaultdict, BFS, Big-O |
| **Multivariable Calculus Reference** | vectors, lines and planes, partial derivatives and gradients, optimization and Lagrange, multiple integrals, Green / Stokes / divergence |

They are listed on every bank's **Notes** page under *Meadow cheat sheets*. Coding questions show the one for their language automatically. To show a sheet on **every** question (say, the calculus sheet for a calc test), add this to your bank:

```json
{ "title": "Calc 3 Midterm", "referenceSheet": "Multivariable", "questions": [ ... ] }
```

**2. Build your own.** Write a Markdown note with a `##` heading for each tab, put it in the bank's `notes/` folder (make one next to a single-file bank), and name it in `referenceSheet`:

```markdown
## Derivatives
- d/dx sin x = cos x ...

## Integrals
- ∫ 1/x dx = ln|x| + C ...
```

```json
{ "title": "AP Calc Practice", "referenceSheet": "AP Calc Formula Sheet" }
```

Images, tables, code and math all work in it. For a single-file bank you can also write the sheet right inside the JSON, with no extra file:

```json
{ "title": "AP Physics 1", "referenceSheet": { "title": "AP Physics Formulas", "content": "## Kinematics\n- v = v₀ + at\n\n## Forces\n- F = ma" } }
```

In Practice mode the card only offers sheets that fit: the bank's chosen sheet, its own reference notes, and the built-in sheet for the question's language or subject. (Even without `referenceSheet`, coding questions pick a bank note with *reference* in its name, like `Java Quick Reference.md` in the sample bank.)

**3. Use none.** For a closed-book test, hide the card and the built-in sheets:

```json
{ "title": "Closed-book Quiz", "referenceSheet": "none", "cheatSheets": "none" }
```

`"cheatSheets"` can also be a list of the built-in sheets to offer, such as `["Java DSA"]`.

**During a test.** Notes are hidden during a test, like a real exam. If students are allowed a reference sheet on the real exam, add `"referenceInTest": true` and the Quick Reference card (only that sheet) stays available during the test.

### Other notes


- **Folder bank:** drop files into the `notes/` folder.
- **Single-file bank:** make a `notes/` folder next to the `.json` file.
- **Any bank:** on the **Notes** page, click **+ Add files** or **+ Add folder**. These are linked, not copied, so edits to the originals show up.

Open notes on the **Notes** page or beside a question with **Ctrl+B**. Markdown, PDF, images, HTML, text and code display inside Meadow. Word and PowerPoint files open in their own app.

Notes in Markdown can include images (`![](diagram.png)`, relative to the note) and math, just like prompts.

## 14. Testing your questions and fixing errors

- **F5** reloads the bank after every edit.
- A **red box** on the overview lists questions that failed to load, with the file and the JSON error position.
- **Compilation failed** on a question you wrote usually means the tests call a method name or signature that the student file doesn't have.
- **"No test entry point found"** means the test file isn't named `Tests.java` / `tests.py` / `tests.js`. Rename it, or set `"tests": { "entry": "YourClass" }`.
- **☰ menu › Compilers & runtimes** shows whether Java and Python were found.
- **Reset question** (on the question page) and **Reset all progress** (on the overview) let you test from a clean start.

## 15. Sharing a bank, and making one with AI

**One file or a zip?** A smaller bank with no pictures is easiest as a single `.json` file. A bigger bank, or anything with images or multi-file coding questions, is best as a zipped folder.

**To share:** zip the bank folder (or the `.json` file together with its images and `notes/` folder) and send the `.zip`. The other person opens it directly with **Open bank › Open bank file** and picks the `.zip`: no unzipping needed. Meadow unpacks it into its own folder and finds the bank inside, even in a subfolder. Opening an updated zip with the same name replaces the old copy and keeps your progress. Progress is stored on each computer separately, in `%APPDATA%\Meadow`.

**To have an AI write a bank:** open **☰ menu › Download AI instructions (.md)** (saves the file) or **Copy AI instructions** (puts it on your clipboard), so you never have to find the file on GitHub. Give it to the AI, attach your notes or an old exam if you have them, and ask, for example:

> Using this format, make a Meadow practice test as a single JSON file on *binary search trees*, with `"calculator": "basic"`: 5 multiple choice, 2 select-all, 2 dropdown, 3 click-and-drag (one ordering, one sort-into-groups, one matching), 3 type-in (use `numeric` where possible), 2 Java coding questions using the Grader test harness (each with `Solution.java`, `Main.java`, hidden `Tests.java` and a `solution`), and 1 essay with `mode: "save"` and a `referenceAnswer`. Give each question a unique `id`, `points`, `topic` and an `explanation`. Double every backslash in LaTeX.

Then open it, press **Save & Grade** with each solution pasted in, and make sure everything scores 100%.

## 16. Pace, pausing, extra time and the calculator

Meadow always records how long you spend on each question (only while the question is open, Meadow is in front, and you have touched the mouse or keyboard in the last 3 minutes). Give questions a target time and Meadow also tells you whether you are **ahead or behind pace**.

**Set a target on a question** with `minutes`:

```json
{ "id": "q4", "title": "Stack steps", "type": "order", "minutes": 2, ... }
```

Any of these work: `2`, `"2"`, `"1.5"`, `"90s"`, `"1:30"`, `"2 min"`, `"1h"`. A bare number is minutes.

**Or set one default for the whole bank** (or one section), so you don't have to write it on every question:

```json
{
  "title": "Week 3 Quiz",
  "minutesPerQuestion": 2,
  "sections": [
    { "title": "Coding", "minutesPerPoint": 1.5, "questions": [ ... ] }
  ]
}
```

- `minutesPerQuestion`: every question gets this target.
- `minutesPerPoint`: the target is points × this, so a 10-point question gets 15 minutes at `1.5`.
- A `minutes` on the question always wins over the defaults. A section's setting wins over the bank's.

**With a time limit, pace is automatic.** If the bank has `timeLimitMinutes`, every question with no target gets a share of the time limit by points (after taking away the questions that have their own `minutes`). A 60-minute test worth 30 points gives a 2-point question 4 minutes.

To turn pace off for a bank, add `"pace": false`.

**Pausing the test clock** (`allowPause`, default `false`):

```json
{ "title": "Week 3 Quiz", "timeLimitMinutes": 30, "allowPause": true, ... }
```

- `false` (or left out): in Test mode the clock keeps running like a real exam, even if the student leaves the test or closes Meadow. There is no Pause button.
- `true`: the clock pauses whenever the student leaves the test, and the Mode card has a **Pause** button. While paused, the questions are hidden behind a *Test paused* screen until **Resume** is pressed.

The setting is fixed when an attempt starts, so changing the file doesn't affect an attempt already in progress. (Pace can be hidden by each student in **Settings › Show pace**.)

**Pace in a timed test:** the question targets are stretched or shrunk so they add up to the time limit you picked (plus any extra time from **Extend time**), minus **2 minutes kept at the end to look back over your answers** (10% of the limit for tests under 20 minutes). For example, questions of 5, 5 and 10 minutes in a 30-minute test get 7, 7 and 14 minutes. *Overall pace* is measured against the test clock itself, so time on the overview or looking back counts, just as it does on the clock. When you are *On pace*, the time left on the clock is what the remaining questions need plus the review time; the side card shows both (*12m 30s for the rest + 2m 00s to review*).

While paused, the **whole window is blurred and locked**: nothing behind the pause card can be clicked, typed into or reached with shortcuts, and the calculator is hidden too. Only the card stays sharp, with **Resume test** (or press **Enter**), **Extend time** and **Go to Home**.

**Extra time** (`allowExtend`, default `false`):

```json
{ "title": "Week 3 Quiz", "timeLimitMinutes": 30, "allowExtend": true, ... }
```

- When a timed attempt starts, the start card has an **Allow extra time (Extend button)** box. `allowExtend` only decides whether it starts ticked; the student can change it before clicking **Start attempt**.
- During the test, **Extend time** (on the Mode card and the pause screen) adds +5, +10, +15, +30 minutes or any number you type (1 to 240). You can extend more than once.
- If the box was **not** ticked, Extend time shows a lock and a warning first (*Unlock extra time?*). Unlocking is allowed, but the attempt is then marked **extra time unlocked during the test** in the attempts list, the Mode card and exports.
- The extra minutes are added to the attempt's limit, so the countdown, the automatic grading when time runs out, and the "took N min" in the attempts list all use the new limit.

**Calculator** (`calculator`, default `"advanced"`):

```json
{ "title": "Week 3 Quiz", "calculator": "basic", ... }
```

| Value | What students get |
|---|---|
| `"advanced"` (or leave it out) | Scientific calculator: powers, roots, logs, sin/cos/tan and their inverses (degrees or radians), factorials, `|x|`, π and e, scientific notation (`1.5E3`), `nCr`/`nPr`, results as fractions |
| `"basic"` | Four-function calculator: + − × ÷, %, decimals, negative numbers, brackets, Ans, memory and **a/b** (decimals to fractions) |
| `"none"` | No calculator at all: no button, and Ctrl+J says it isn't allowed |

- Put `"calculator"` on a **section** or a single **question** to change it just there, for example a no-calculator section: `{ "title": "Part A (no calculator)", "calculator": "none", "questions": [...] }`. The question's setting wins over its section's, and the section's over the bank's.
- `"four-function"` and `"scientific"` also work, as do `true` (advanced) and `false` (none). A misspelled value shows an error on the overview and the bank's setting is used instead.
- Like pausing, a test attempt keeps the bank's calculator setting it started with.

**Using the calculator:** click the calculator button in the top bar, **Calculator** under a question, or press **Ctrl+J**. It opens in a side panel next to the question (drag its left edge to resize, double-click the edge to reset). Type with the keyboard or click the keys: `*` and `/` show as × and ÷, **Enter** calculates, **Esc** clears, **↑/↓** go through earlier calculations, and starting with an operator carries on from the last answer (`Ans`). Missing closing brackets are added for you, and mistakes get a plain-English message ("Can't divide by zero"). **Insert into answer** types the result into the answer box (or code editor) you were last in. **Copy** copies it, **a/b** converts decimals to fractions, on both calculators: typed decimals (`0.75` → `3/4`, `11.733333` → `176/15`) and results (`1÷3` → `1/3`, `π÷6` → `π/6`), in the result, the live preview and the history; click it again for decimals. Results with no exact fraction (`√2`) say so, and the memory keys (MC, MR, M+, M−, MS) work like a handheld calculator. History shows each calculation as written math; click one to edit and reuse it. The entry, Ans, memory and history stay while you move between questions, hide the panel or restart Meadow (each bank keeps its own). The keypad can be hidden for a smaller panel; **☰ › Reset calculator** clears everything.

**What you see:**

- On a question: time spent and the target (`1m 20s / 2m 00s`), a bar that turns amber near the target and red past it, and "40s left for this question" or "30s over target".
- **Overall pace** (on the question page and the overview): each question you've answered earns its target time; one you're still on earns up to its target. If that adds up to more than the time you've actually spent, you're **ahead**; less, you're **behind**.
- The overview's **Time** column shows time spent / target for every question, in amber when over. Exports include both.
- In Test mode each attempt keeps its own times.

## 17. Practice mode, Test mode, the AI tutor and exporting

Every bank's overview page has a **Mode** switch:

- **Practice**: hints, notes, "Show correct answer" and the AI tutor are all available. Untick **Show my scores** to hide grades until you click *Reveal this score*. Tick **AI explains wrong answers automatically** to get an explanation as soon as an answer is wrong.
- **Test**: click **Start attempt** after choosing a **time limit** (type minutes, use a quick pick, or tick *No time limit*; the bank's `timeLimitMinutes` is suggested). A countdown shows in the top bar, turns red in the last 5 minutes and warns you at 5 and 1 minutes. By default the clock **keeps running** like a real exam: switching to Practice, going home, opening another bank or closing Meadow does not stop it, and if it reaches 0 while you are away your saved answers are graded. If the bank has `"allowPause": true` (see section 16), the clock **pauses** whenever you leave the test (the top bar shows *paused*; click it to go back and the clock starts again from where it stopped), and a **Pause** button on the Mode card stops the clock and hides the questions until you press **Resume**. When it reaches 0, your last saved answers (and anything typed but not saved) are graded automatically. During the test there are no hints, notes, answers or AI. Answers are only saved, unless you turned on Save & Grade for the test (see *Test options* below; on by default for coding questions). When you click **Finish test & see results**, everything is graded at once and you can review it (the AI tutor turns back on for the review). Every attempt is kept: the **Test attempts** table shows each one with its time limit, how long it took and its score. Click **Review** to look back at one. When an attempt is finished, choose a time limit again and click **Start attempt N** to try again.
- **Attempts in Practice**: click **New practice attempt** to start over with blank answers. Your earlier practice attempts are kept, and **Open** switches back to one. Practice and test attempts are separate. The **Study timer…** button gives you a simple countdown for practice that grades nothing.
- **Reset test**: while a test attempt is running, **Reset test** (on the Mode card, and in the button row above the question list) throws that attempt away: its saved answers and its clock are deleted and you are back at *Ready to start*. When no attempt is running, **Clear test history** deletes every finished test attempt. Practice answers are never touched.
- **Autosave** (off by default): tick **Autosave** under any question, on the Mode card, or in **Settings**. Your answer is then saved (like pressing **Save**, never graded) a few seconds after you stop changing it and when you move to another question. Autosaves replace each other, so your list of submissions doesn't fill up; **Save & Grade** still works as usual. Handy in Test mode, where your last *saved* answer is what gets graded.
- **Time and pace**: see section 16.
- **Reading passages (SAT style)**: see section 9.
- **Quick Reference on coding questions**: if the bank has a Markdown note (one with *reference* in its name is picked first), coding questions show it under the prompt with each `##` section as a tab, like a Java API sheet. Click its header to fold it away, or the detach button to pop it out into a window you can drag, resize from the corner and fold down to its title bar. Meadow remembers your choice. It is hidden during a test, like other notes. The sample bank has `Java Quick Reference.md` as an example.
- **Typing math**: number and formula boxes are real math editors. Type `sqrt` and you get a proper √ with the bar over what you type next; `cbrt` gives a cube root; `pi` becomes π; `/` makes a stacked fraction and `^` a superscript. To change which root it is, **click the small number on the root** (the 3 in ∛), which selects it, and type a new one. On a square root, **click the √ sign**: a 2 appears selected, so typing 3 makes it a cube root. Arrow keys move in and out of fractions, powers and roots.
- **Convert to fraction**: when a number or formula box holds a decimal that is a fraction, a small **a/b Convert to fraction** chip appears under it (`0.75 → 3/4`, `11.733333 → 176/15`, `0.5x + 0.333 → (1/2)x + 1/3`). Click it to swap the decimals for exact fractions; Ctrl+Z puts them back. Repeating decimals need a few repeats typed (`0.333`, `0.1666`), so `3.1416` is never turned into a fraction. In the calculator, **a/b** does the same for results.
- **Flag for review**: not sure about an answer? Click **Flag for review** on the question's blue header (or press **Alt+F**). Flagged questions get a flag in the question list, a **Review flagged (N)** button on the overview, and a *N flagged · Next flagged* box beside each question (**Alt+Shift+F** jumps to the next one). If you click **Finish test** with questions still flagged, Meadow lists them and offers **Review flagged** first. Flags are only reminders: they never change your score, and each attempt has its own.
- **I don't know**: under the answer of every auto-graded question there is a small **I don't know** button, kept apart from the answer choices. Use it when you would rather give up than guess: in Practice it is graded straight away as **0 points** (and uses a graded attempt); in Test mode it is saved as your answer and scores 0 when the test is graded, unless you save a real answer afterwards. Whatever you had typed or picked stays in the answer box. The tutor can still explain the question, and exports show *I don't know*. Meadow then shows the correct answer straight away, so you can learn from it. To keep it hidden for a question, section or whole bank, add `"idkShowsAnswer": false`. Answers are never shown during a test.
- **Coding questions**: the editor follows the light/dark theme, has **A−/A+** for the code size, and a handle under each file to make it taller or shorter (double-click it to fit the code again). **Run** (Ctrl+') shows the program's output with an exit-code / time chip; **Input** opens a box for what the program reads from stdin.

**AI tutor:** click the **Settings** button in the top bar (the sliders icon, or Ctrl+,), paste an OpenAI API key and click **Save key** (see *ChatGPT tutor: getting an API key* in `README.md`). Under each graded submission, click **Explain my mistake**. You get a short, bullet-point explanation of why your answer is wrong and why the right answer is right, and you can ask follow-up questions. The key is encrypted and never shown again.

**Test options** (on the card where you start a test attempt; Meadow remembers your last choices):

- **Save & Grade during the test**: separately for coding questions (on by default, up to 20 graded submissions each) and other questions (off by default; 1 graded submission when you turn it on). Graded answers show their score straight away, and each question keeps its best graded score.
- **Questions**: *Move freely* (default) or *One question at a time*: you only see the question you are on, **Next question** saves it and locks it, you can't go back, and later questions (and their titles) stay hidden.
- **Time per question**: *No limit* (default), *each question's target time*, or the same number of minutes for every question. When it runs out your answer is saved and you are moved on.
- With *one question at a time* **and** a time per question, extra time (Extend) is switched off; with only one of them it is still available.
- When a question's time runs out with *Move freely*, you can still open it again later to look at it, but it is read-only. With *One question at a time*, the overview hides the question list and just shows which question you are on; after the last one you are asked to finish the test.

**Export:** **Export results** on the overview (or **Ctrl+E**) saves a Markdown or JSON file with every question, your answers, scores, the correct answers and everything the AI tutor wrote, so you can paste it into notes or another AI.
