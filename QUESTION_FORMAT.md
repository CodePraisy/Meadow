# Instructions for an AI: write a Meadow question bank

> **For the person using this file:** give this whole file to ChatGPT, Claude or another AI, then add your topic, notes, slides or an old exam, and say how many questions of each kind you want. In Meadow: **☰ menu › Download AI instructions (.md)** (or **Copy AI instructions**). The friendly, step-by-step guide for people is **HOW TO MAKE QUESTIONS.md**.

---

**You (the AI) are writing a practice test for Meadow**, an offline app that works like PrairieLearn: it shows questions, grades answers and keeps scores. Follow these rules:

1. **Output one JSON file** (a *single-file bank*) unless the user asks for a folder bank. Give it in one code block, then tell the user to save it as `Something.json` and open it with **Open bank › Open bank file**.
2. The JSON must be **valid**: double quotes, no comments, no trailing commas. **Double every backslash** in LaTeX (`"$\\frac{1}{2}$"`), because `\n`, `\t`, `\f`, `\b`, `\r`, `\u` are JSON escapes.
3. Give every question a unique, short, kebab-case `id`, plus `title`, `points`, `topic` and an `explanation` that teaches the idea, not just the answer.
4. Use the question type that fits the skill (sections 3–7): `mcq` / `checkbox`, `text` (numbers with `numeric`, formulas with `"math": true`), `dropdown`, `drag`, `code`, `essay`, `frq`, and add a `passage` for reading questions.
5. Make answers **auto-gradable** wherever possible, and check every answer key twice: a wrong key is the worst mistake you can make. For coding questions, make sure the `solution` passes every test.
6. Group questions into `sections` (e.g. *Part A: no calculator*) when the user's material has parts. Set `timeLimitMinutes` if the user mentions a time limit.
7. If the course has a formula sheet or API reference, add a **cheat sheet** (section 1, `referenceSheet`) or suggest the built-in one that fits.
8. Don't invent features that aren't listed here. If the user asks for something Meadow can't do, say so and use the closest option.

The rest of this file is the complete format. When downloaded from Meadow, it is followed by an **appendix with the full how-to guide**: worked examples of every question type and option. Read both before writing.

---

## 1. The bank

```json
{
  "title": "Practice Test 1",
  "description": "Shown on the overview page (Markdown).",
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
- In a **folder bank**, a question entry can be just its folder name — `"questions": ["heap-mcq", "k-largest"]` — and Meadow reads `questions/heap-mcq/info.json`. If `bank.json` lists no questions, every folder under `questions/` is loaded in name order.
- `timeLimitMinutes` (optional) is the suggested time limit when you start a Test attempt (you can change it each time) and the default for the Practice study timer.
- `notes` (optional, folder banks): a folder or list of folders of notes. Defaults to `notes/`.
- `allowPause` (optional, default `false`): `false` = in Test mode the clock keeps running like a real exam, even if you leave the test or close Meadow. `true` = the clock pauses when you leave the test, and there is a **Pause** button that hides the questions until you resume. Also accepted: `pauseEnabled`. While paused the whole window is blurred and locked until **Resume** (or Enter).
- `allowExtend` (optional, default `false`): whether **Allow extra time (Extend button)** starts ticked when a timed test attempt starts. With it on, **Extend time** adds minutes during the test. With it off, Extend time can still be unlocked after a warning, and the attempt is marked *extra time unlocked during the test*. Also accepted: `allowExtraTime`.
- `calculator` (optional, default `"advanced"`): the calculator panel (Ctrl+J). `"advanced"` / `"scientific"` = scientific (powers, roots, logs, trig and inverse trig in degrees or radians, factorials, `|x|`, π, e, E notation, fractions); `"basic"` / `"four-function"` = + − × ÷, %, decimals, negatives, brackets; `"none"` = no calculator. Put it on a **section** or a **question** to change it just there (question wins over section, section over bank). A test attempt keeps the setting it started with.
- **Shuffle** (optional, off by default): `"shuffle": true` on a section shows its questions in random order; `"shuffleQuestions": true` on the bank does that for every section (a section can opt out with `"shuffle": false`); `"shuffleSections": true` on the bank shuffles the order of the sections. A new order is picked for each attempt and kept while you work.
- **Cheat sheets** (optional): Meadow has built-in sheets (*Java DSA Quick Reference*, *Python DSA Quick Reference*, *Multivariable Calculus Reference*). `"cheatSheets"`: `"all"` (default), `"none"`, or a list of names such as `["Java DSA", "Multivariable"]` picks which appear on the Notes page. `"referenceSheet"`: the name of one note (a built-in sheet or the bank's own Markdown note) shown as a **Quick Reference card** on every question, with each `##` heading as a tab; `"none"` hides the card. Without it, coding questions show the bank's note with *reference* in its name, or the built-in sheet for their language. `"referenceInTest": true` keeps the card visible during a test, like a formula sheet on a real exam (otherwise all notes are hidden during tests). To write your own sheet, make a Markdown note with `##` sections.
- **Pace** (optional): `minutesPerQuestion` (same target for every question) or `minutesPerPoint` (target = points × this), on the bank or on a section. A question's own `minutes` wins. With `timeLimitMinutes`, questions that have no target share the rest of the limit by points. `"pace": false` turns pace off.

## 2. Fields every question can use

| Field | Meaning |
|---|---|
| `id` | Unique id (inline questions). Folder questions use the folder name. **Changing it resets progress.** |
| `title` | Shown in the list and question header |
| `type` | `mcq`, `checkbox`, `text`, `dropdown`, `essay`, `drag` (also `order`, `categorize`, `match`) or `code` (see below) |
| `prompt` | The question, in **Markdown** with LaTeX math (`$x^2$`, `$$\sum_i i$$`). In a folder you can put it in `question.md` instead. |
| `points` | Points the question is worth (default 1; coding default 10) |
| `topic` | Short label shown in the list |
| `mode` | `"grade"` → **Save & Grade** + **Save only** buttons. `"save"` → only **Save** (not auto-graded). Default: `grade` if the question has an answer key or tests, otherwise `save`. |
| `maxAttempts` | Limit graded attempts (default unlimited) |
| `calculator` | `"advanced"`, `"basic"` or `"none"` for this question only (default: the section's or bank's). |
| `minutes` | Pace target: how long the question should take (`2`, `"90s"`, `"1:30"`; a bare number is minutes). Meadow shows whether the student is ahead or behind. |
| `hint` | Markdown shown when the student clicks **Show hint** |
| `explanation` | Markdown shown in the **Correct answer** panel (or `explanation.md`) |
| `reveal` | When the correct answer can be shown: `button` (default: after a submission, via a button), `after-submit`, `after-correct`, `never`. It's always shown after a 100% score or once attempts run out. |

> **LaTeX inside JSON:** backslashes must be doubled — `"$O(\\log n)$"`. (Meadow forgives a single `\log`, but `\n`, `\t`, `\f`, `\b`, `\r` and `\u` are real JSON escapes, so write `\\frac`, `\\times`, `\\beta` and similar.) Or keep math-heavy prompts in a `question.md` file, where no escaping is needed.

### Images

Paths are relative to the **question's folder** (folder banks) or to the **folder holding the .json file** (single-file banks):

```markdown
![BST](tree.png)                          <!-- full size -->
<img src="images/tree.png" width="300">   <!-- set the width -->
```

Images work in prompts, choices, labels, hints, explanations and notes. An inline question can also set `"dir": "some/folder"` to pick its own base folder for images.

### Reading passages (any question type)

| Field | Meaning |
|---|---|
| `passage` | Markdown text (or a list of lines, or a file name ending in .md) shown beside the question, SAT style. On a section, shared by all its questions. |
| `passageFile` | A file with the passage, relative to the question folder (or the bank for a section). A `passage.md` in a question folder is used automatically. |
| `passageTitle` | Heading above the passage, e.g. `"Text 1"`. |
| `passageLineNumbers` | `true` to number each line (every 5th shown). Write one line of the passage per line. |

### Free response (`"type": "frq"`)

| Field | Meaning |
|---|---|
| `parts` | List of parts, lettered (a), (b)… Each: `prompt` (Markdown), `rubric` / `scoringGuidelines` (strings worth 1 point, or `{ "text", "points" }`), optional `points`, `sample`, `label`, `rows`. |
| `points` | Optional; defaults to the sum of the parts. |

FRQs are never auto-graded: after saving, the student (or a teacher) ticks the scoring points earned and saves the score.

### Images in light and dark mode

Reference an image once (`![graph](graph.png)`). If a file named `graph.dark.png` sits next to it, dark mode shows that one instead; otherwise the same image is used in both themes. Works for png, jpg, gif, svg and webp.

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

### Dropdowns — `dropdown`

A blank with `choices` is shown as a dropdown menu. `answer` is the choice's text, letter (`"A"` = first) or position (`0` = first); or mark the choice with `"correct": true`.

```json
{ "type": "dropdown", "choices": ["O(1)", "O(log n)", "O(n)"], "answer": "O(log n)" }
{ "type": "dropdown", "blanks": [
    { "label": "Push:", "choices": ["O(1)", "O(n)"], "answer": "O(1)" },
    { "label": "Search:", "choices": [{ "text": "O(1)" }, { "text": "O(n)", "correct": true }] } ] }
```

Options are plain text. Dropdown and type-in blanks can be mixed in one `text` question.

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
- [ ] Every `id` is unique; every question has `title`, `points`, `topic`, `explanation`.
- [ ] Every answer key is right; numeric answers have a sensible `tolerance`; formula answers use `"math": true`.
- [ ] Every coding `solution` passes its tests, and the starter code compiles.
- [ ] FRQ parts have `rubric` points that add up to the part's points, plus a `sample`.
- [ ] The mix of question types and the total points match what the user asked for.
