# How to make questions for Meadow

This is the step-by-step guide. For every field and option, see **QUESTION_FORMAT.md** (in the app: **☰ menu › Question format reference**, or **F1**).

**Contents**

1. [Start Meadow](#1-start-meadow)
2. [Pick a layout: one file or a folder](#2-pick-a-layout-one-file-or-a-folder)
3. [Your first bank in 5 minutes (single file)](#3-your-first-bank-in-5-minutes-single-file)
4. [Writing prompts: Markdown, code and math](#4-writing-prompts-markdown-code-and-math)
5. [Adding images](#5-adding-images)
6. [Multiple choice and select-all](#6-multiple-choice-and-select-all)
7. [Type-in boxes](#7-type-in-boxes)
8. [Save-only (written) questions](#8-save-only-written-questions)
9. [Coding questions, step by step](#9-coding-questions-step-by-step)
10. [Notes](#10-notes)
11. [Testing your questions and fixing errors](#11-testing-your-questions-and-fixing-errors)
12. [Sharing a bank, and making one with AI](#12-sharing-a-bank-and-making-one-with-ai)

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

## 3. Your first bank in 5 minutes (single file)

1. Make a new text file called `Week 3 Quiz.json` (in Notepad, choose *Save as type: All files*, or use VS Code).
2. Paste this in:

```json
{
  "title": "Week 3 Quiz",
  "questions": [
    {
      "id": "q1",
      "title": "Stack order",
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
    }
  ]
}
```

3. In Meadow: **Open bank › Open bank file**, then pick the file.
4. Edit the file, save it, and press **F5** in Meadow to reload. Your answers are kept.

**JSON rules that catch people out**

- Text goes in `"double quotes"`. Put a comma between items, but **not after the last one**.
- A new line inside text is written `\n`. A quote inside text is written `\"`.
- A backslash is written `\\`, which matters for LaTeX: `"$\\frac{1}{2}$"`.
- Every question needs its own `id`. If you change an `id`, the saved progress for that question goes away.

If a question has a mistake, Meadow still opens the rest and shows a red box naming the file and line.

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

**Long prompts:** in a folder bank, put the prompt in a `question.md` file next to `info.json` instead of the `"prompt"` field. You can write it in any Markdown editor, and there's no `\n` or `\\` escaping to worry about.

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

## 8. Save-only (written) questions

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

**Save & Grade vs. Save only.** Questions with an answer key or tests get both buttons: **Save & Grade** scores the answer, and **Save only** keeps it without using an attempt. Questions with `"mode": "save"` or no key get just **Save**.

## 9. Coding questions, step by step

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

## 10. Notes

- **Folder bank:** drop files into the `notes/` folder.
- **Single-file bank:** make a `notes/` folder next to the `.json` file.
- **Any bank:** on the **Notes** page, click **+ Add files** or **+ Add folder**. These are linked, not copied, so edits to the originals show up.

Open notes on the **Notes** page or beside a question with **Ctrl+B**. Markdown, PDF, images, HTML, text and code display inside Meadow. Word and PowerPoint files open in their own app.

Notes in Markdown can include images (`![](diagram.png)`, relative to the note) and math, just like prompts.

## 11. Testing your questions and fixing errors

- **F5** reloads the bank after every edit.
- A **red box** on the overview lists questions that failed to load, with the file and the JSON error position.
- **Compilation failed** on a question you wrote usually means the tests call a method name or signature that the student file doesn't have.
- **"No test entry point found"** means the test file isn't named `Tests.java` / `tests.py` / `tests.js`. Rename it, or set `"tests": { "entry": "YourClass" }`.
- **☰ menu › Compilers & runtimes** shows whether Java and Python were found.
- **Reset question** (on the question page) and **Reset all progress** (on the overview) let you test from a clean start.

## 12. Sharing a bank, and making one with AI

**To share:** zip the bank folder, or the `.json` file together with its `images/` and `notes/` folders. The other person unzips it and opens it in Meadow. Progress is stored on each computer separately, in `%APPDATA%\Meadow`.

**To have an AI write a bank:** give it **QUESTION_FORMAT.md** and ask, for example:

> Using this format, make a Meadow practice test as a single JSON file on *binary search trees*: 5 multiple choice, 2 select-all, 3 type-in (use `numeric` where possible), 2 Java coding questions using the Grader test harness (each with `Solution.java`, `Main.java`, hidden `Tests.java` and a `solution`), and 1 essay with `mode: "save"` and a `referenceAnswer`. Give each question a unique `id`, `points`, `topic` and an `explanation`. Double every backslash in LaTeX.

Then open it, press **Save & Grade** with each solution pasted in, and make sure everything scores 100%.

## 13. Practice mode, Test mode, the AI tutor and exporting

Every bank's overview page has a **Mode** switch:

- **Practice**: hints, notes, "Show correct answer" and the AI tutor are all available. Untick **Show my scores** to hide grades until you click *Reveal this score*. Tick **AI explains wrong answers automatically** to get an explanation as soon as an answer is wrong.
- **Test**: click **Start attempt** after choosing a **time limit** (type minutes, use a quick pick, or tick *No time limit*; the bank's `timeLimitMinutes` is suggested). A countdown shows in the top bar, turns red in the last 5 minutes and warns you at 5 and 1 minutes. The clock only runs while you are in the test: it **pauses** when you switch to Practice, go to the home page, open another bank or close Meadow, and the top bar shows *paused*. Click the paused clock to go back; it starts again from where it stopped. When it reaches 0, your last saved answers (and anything typed but not saved) are graded automatically. During the test there are no hints, notes, answers or AI. Answers are only saved. When you click **Finish test & see results**, everything is graded at once and you can review it (the AI tutor turns back on for the review). Every attempt is kept: the **Test attempts** table shows each one with its time limit, how long it took and its score. Click **Review** to look back at one. When an attempt is finished, choose a time limit again and click **Start attempt N** to try again.
- **Attempts in Practice**: click **New practice attempt** to start over with blank answers. Your earlier practice attempts are kept, and **Open** switches back to one. Practice and test attempts are separate. The **Study timer…** button gives you a simple countdown for practice that grades nothing.

**AI tutor:** click the **Settings** button in the top bar (the sliders icon, or Ctrl+,), paste an OpenAI API key and click **Save key** (see *ChatGPT tutor: getting an API key* in `README.md`). Under each graded submission, click **Explain my mistake**. You get a short, bullet-point explanation of why your answer is wrong and why the right answer is right, and you can ask follow-up questions. The key is encrypted and never shown again.

**Export:** **Export results** on the overview (or **Ctrl+E**) saves a Markdown or JSON file with every question, your answers, scores, the correct answers and everything the AI tutor wrote, so you can paste it into notes or another AI.
