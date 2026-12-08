// Builds "Practice Test 1 - Data Structures (Java).json": a single-file bank you can open in Meadow
// with File > Open Bank File. Run:  node build-practice-test.js
// (Writing it as JS keeps the Java code readable; the output is plain JSON.)
const fs = require('fs');
const path = require('path');
const r = String.raw;

const bank = {
  title: 'Practice Test 1 — Data Structures (Java)',
  description: r`Timed practice test: 13 questions, 60 points. Start the 75-minute timer when you're ready. Coding questions are auto-graded with hidden tests — use **Run** to try your own \`Main\` first.`,
  timeLimitMinutes: 75,
  sections: [
    { title: 'Part A — Concepts', questions: [] },
    { title: 'Part B — Short answer', questions: [] },
    { title: 'Part C — Coding', questions: [] },
    { title: 'Part D — Written', questions: [] }
  ]
};
const [A, B, C, D] = bank.sections.map(s => s.questions);

// ---------------------------------------------------------------- Part A
A.push({
  id: 'arraylist-get', title: 'ArrayList access', topic: 'Lists', type: 'mcq', points: 2, shuffle: true,
  prompt: r`What is the time complexity of \`list.get(i)\` on a Java \`ArrayList\` with $n$ elements?`,
  choices: [
    { text: r`$O(1)$`, correct: true, feedback: 'An ArrayList is backed by an array, so indexing is direct.' },
    { text: r`$O(\log n)$` },
    { text: r`$O(n)$`, feedback: 'That would be LinkedList.get(i).' },
    { text: r`$O(i)$`, feedback: 'That is LinkedList behaviour (walk i nodes).' }
  ]
});
A.push({
  id: 'bst-sorted-traversal', title: 'Sorted traversal', topic: 'Trees', type: 'mcq', points: 2, shuffle: true,
  prompt: 'Which traversal of a binary **search** tree visits the keys in ascending order?',
  choices: [
    { text: 'Pre-order' },
    { text: 'In-order', correct: true },
    { text: 'Post-order' },
    { text: 'Level-order (breadth-first)' }
  ],
  explanation: 'In-order visits left subtree, node, right subtree — exactly the BST ordering.'
});
A.push({
  id: 'hash-table-truths', title: 'Hash tables', topic: 'Hashing', type: 'checkbox', points: 4, partialCredit: true,
  prompt: 'Select **all** statements that are true about a hash table that uses separate chaining.',
  choices: [
    { text: r`Average-case lookup is $O(1)$ when the load factor is kept bounded.`, correct: true },
    { text: r`Worst-case lookup is $O(n)$ if every key lands in the same bucket.`, correct: true },
    { text: r`Iterating over a \`HashMap\` returns keys in sorted order.`, feedback: 'Use a TreeMap for sorted order.' },
    { text: r`If \`a.equals(b)\` then \`a.hashCode() == b.hashCode()\` must hold.`, correct: true },
    { text: r`If \`a.hashCode() == b.hashCode()\` then \`a.equals(b)\` must be true.`, feedback: 'Different keys may collide.' }
  ]
});
A.push({
  id: 'loop-complexity', title: 'Nested loop complexity', topic: 'Big-O', type: 'mcq', points: 3, shuffle: true,
  prompt: r`What is the tightest Big-O bound for this code?

\`\`\`java
for (int i = 0; i < n; i++) {
    for (int j = 1; j < n; j *= 2) {
        count++;
    }
}
\`\`\``,
  choices: [
    { text: r`$O(n)$` },
    { text: r`$O(n \log n)$`, correct: true, feedback: 'The outer loop runs n times; the inner loop doubles j, so it runs about log₂ n times.' },
    { text: r`$O(n^2)$`, feedback: 'The inner loop does not step by 1.' },
    { text: r`$O(\log^2 n)$` }
  ]
});
A.push({
  id: 'queue-vs-stack', title: 'Pick the structure', topic: 'Stacks & Queues', type: 'mcq', points: 2, shuffle: true,
  prompt: 'Breadth-first search of a graph needs to process vertices in the order they were discovered. Which structure should hold the frontier?',
  choices: [
    { text: 'A queue (FIFO)', correct: true },
    { text: 'A stack (LIFO)', feedback: 'A stack gives depth-first order.' },
    { text: 'A priority queue keyed by vertex id' },
    { text: 'A hash set' }
  ]
});

// ---------------------------------------------------------------- Part B
B.push({
  id: 'max-nodes-height', title: 'Maximum nodes', topic: 'Trees', type: 'text', points: 2,
  prompt: r`What is the **maximum** number of nodes in a binary tree of height $4$? (A single node has height $0$.)`,
  label: 'Nodes =', numeric: 31, tolerance: 0,
  explanation: r`A perfect tree of height $h$ has $2^{h+1} - 1 = 2^5 - 1 = 31$ nodes.`
});
B.push({
  id: 'heap-array', title: 'Heap in an array', topic: 'Heaps', type: 'text', points: 3,
  prompt: r`A **min-heap** is stored in an array with the root at index 0:

\`[1, 3, 2, 7, 4, 5]\`

Answer each part.`,
  blanks: [
    { label: 'Index of the parent of index 9:', numeric: 4 },
    { label: 'Index of the left child of index 3:', numeric: 7 },
    { label: r`Value at index 0 after one call to \`poll()\`:`, numeric: 2 }
  ],
  explanation: r`Parent of $i$ is $\lfloor (i-1)/2 \rfloor = 4$. Left child of $i$ is $2i+1 = 7$. After \`poll()\` the next smallest value, $2$, becomes the root.`
});
B.push({
  id: 'java-fifo-interface', title: 'Java collections', topic: 'Stacks & Queues', type: 'text', points: 1,
  prompt: r`\`LinkedList<Integer> q = new LinkedList<>();\` can be stored in a variable whose type is a Java interface for first-in-first-out collections. Name that interface (one word).`,
  label: 'Interface:', answers: ['Queue', 'Queue<Integer>', 'Deque', 'Deque<Integer>'],
  explanation: r`\`Queue<Integer> q = new LinkedList<>();\` (\`Deque\` also works).`
});

// ---------------------------------------------------------------- Part C
C.push({
  id: 'balanced-brackets', title: 'Balanced brackets', topic: 'Stacks', type: 'code', language: 'java', points: 10,
  prompt: r`Implement \`isBalanced(String s)\` in **Solution.java**. Return \`true\` if every bracket in \`s\` — \`()\`, \`[]\` and \`{}\` — is closed by the matching bracket in the right order. Ignore every other character.

| Input | Output |
|---|---|
| \`"(a[b]{c})"\` | \`true\` |
| \`"([)]"\` | \`false\` |
| \`"(("\` | \`false\` |
| \`""\` | \`true\` |

*Hint: use a stack.*`,
  hint: 'Push opening brackets. On a closing bracket, the stack must be non-empty and its top must be the matching opener.',
  main: 'Main', gradedFiles: ['Solution.java'], fileOrder: ['Solution.java', 'Main.java'],
  fileNotes: { 'Main.java': 'Use this to test your code with **Run**. It is not graded.' },
  files: {
    'Solution.java': r`import java.util.*;

public class Solution {
    public boolean isBalanced(String s) {
        // TODO
        return false;
    }
}
`,
    'Main.java': r`public class Main {
    public static void main(String[] args) {
        Solution sol = new Solution();
        System.out.println(sol.isBalanced("(a[b]{c})")); // true
        System.out.println(sol.isBalanced("([)]"));      // false
    }
}
`
  },
  tests: {
    files: {
      'Tests.java': r`public class Tests {
    static boolean b(String s) { return new Solution().isBalanced(s); }

    public static void main(String[] args) {
        Grader.test("Examples", 3, () -> {
            Grader.assertEquals(true, b("(a[b]{c})"), "isBalanced(\"(a[b]{c})\")");
            Grader.assertEquals(false, b("([)]"), "isBalanced(\"([)]\")");
            Grader.assertEquals(false, b("(("), "isBalanced(\"((\")");
            Grader.assertEquals(true, b(""), "isBalanced(\"\")");
        });
        Grader.test("Closing bracket first", 2, () -> {
            Grader.assertEquals(false, b(")("), "isBalanced(\")(\")");
            Grader.assertEquals(false, b("]"), "isBalanced(\"]\")");
        });
        Grader.test("Nested and sequential", 3, () -> {
            Grader.assertEquals(true, b("{[()()]}[]"), "isBalanced(\"{[()()]}[]\")");
            Grader.assertEquals(false, b("{[(])}"), "isBalanced(\"{[(])}\")");
            Grader.assertEquals(true, b("no brackets at all"), "isBalanced(\"no brackets at all\")");
        });
        Grader.test("Long input (100,000 brackets)", 2, () -> {
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < 50000; i++) sb.append('(');
            for (int i = 0; i < 50000; i++) sb.append(')');
            Grader.assertEquals(true, b(sb.toString()), "long balanced input");
            Grader.assertEquals(false, b(sb.toString() + "("), "long unbalanced input");
        });
    }
}
`
    }
  },
  solution: {
    'Solution.java': r`import java.util.*;

public class Solution {
    public boolean isBalanced(String s) {
        Deque<Character> stack = new ArrayDeque<>();
        for (char c : s.toCharArray()) {
            if (c == '(' || c == '[' || c == '{') {
                stack.push(c);
            } else if (c == ')' || c == ']' || c == '}') {
                if (stack.isEmpty()) return false;
                char open = stack.pop();
                if ((c == ')' && open != '(') || (c == ']' && open != '[') || (c == '}' && open != '{')) return false;
            }
        }
        return stack.isEmpty();
    }
}
`
  }
});

C.push({
  id: 'reverse-linked-list', title: 'Reverse a linked list', topic: 'Linked Lists', type: 'code', language: 'java', points: 10,
  prompt: r`Implement \`reverse(Node head)\` in **Solution.java**. It should reverse a singly linked list **in place** and return the new head. Do not create new \`Node\` objects.

\`1 → 2 → 3 → null\` becomes \`3 → 2 → 1 → null\`. Reversing \`null\` returns \`null\`.`,
  main: 'Main', gradedFiles: ['Solution.java'], readOnly: ['Node.java'], fileOrder: ['Solution.java', 'Node.java', 'Main.java'],
  files: {
    'Solution.java': r`public class Solution {
    public Node reverse(Node head) {
        // TODO
        return head;
    }
}
`,
    'Node.java': r`public class Node {
    public int val;
    public Node next;

    public Node(int val) { this.val = val; }
    public Node(int val, Node next) { this.val = val; this.next = next; }
}
`,
    'Main.java': r`public class Main {
    static String show(Node n) {
        StringBuilder sb = new StringBuilder();
        for (; n != null; n = n.next) sb.append(n.val).append(" -> ");
        return sb.append("null").toString();
    }

    public static void main(String[] args) {
        Node list = new Node(1, new Node(2, new Node(3)));
        System.out.println(show(list));
        System.out.println(show(new Solution().reverse(list)));
    }
}
`
  },
  tests: {
    files: {
      // Node.java is re-supplied so a modified copy can't affect grading.
      'Node.java': r`public class Node {
    public int val;
    public Node next;

    public Node(int val) { this.val = val; }
    public Node(int val, Node next) { this.val = val; this.next = next; }
}
`,
      'Tests.java': r`import java.util.*;

public class Tests {
    static Node build(int... vals) {
        Node head = null;
        for (int i = vals.length - 1; i >= 0; i--) head = new Node(vals[i], head);
        return head;
    }

    static List<Integer> toList(Node n) {
        List<Integer> out = new ArrayList<>();
        int guard = 0;
        for (; n != null; n = n.next) {
            out.add(n.val);
            if (++guard > 2_000_000) Grader.fail("The list has a cycle after reversing.");
        }
        return out;
    }

    public static void main(String[] args) {
        Grader.test("Three nodes", 3, () ->
            Grader.assertEquals(List.of(3, 2, 1), toList(new Solution().reverse(build(1, 2, 3)))));
        Grader.test("Empty list (null)", 1, () ->
            Grader.assertEquals(null, new Solution().reverse(null)));
        Grader.test("Single node", 1, () ->
            Grader.assertEquals(List.of(7), toList(new Solution().reverse(build(7)))));
        Grader.test("Reverses in place (no new nodes)", 2, () -> {
            Node a = build(1, 2, 3, 4);
            Set<Node> before = Collections.newSetFromMap(new IdentityHashMap<>());
            for (Node n = a; n != null; n = n.next) before.add(n);
            Node r = new Solution().reverse(a);
            for (Node n = r; n != null; n = n.next) Grader.assertTrue(before.contains(n), "A new Node was created.");
        });
        Grader.test("Long list (1,000,000 nodes)", 3, () -> {
            int n = 1_000_000;
            int[] vals = new int[n];
            for (int i = 0; i < n; i++) vals[i] = i;
            List<Integer> got = toList(new Solution().reverse(build(vals)));
            Grader.assertEquals(n, got.size(), "size");
            Grader.assertEquals(n - 1, got.get(0), "first value");
            Grader.assertEquals(0, got.get(n - 1), "last value");
        });
    }
}
`
    }
  },
  solution: {
    'Solution.java': r`public class Solution {
    public Node reverse(Node head) {
        Node prev = null;
        while (head != null) {
            Node next = head.next;
            head.next = prev;
            prev = head;
            head = next;
        }
        return prev;
    }
}
`
  }
});

C.push({
  id: 'first-occurrence', title: 'Binary search: first occurrence', topic: 'Searching', type: 'code', language: 'java', points: 8,
  prompt: r`Implement \`firstIndexOf(int[] a, int target)\`. The array \`a\` is sorted in non-decreasing order and **may contain duplicates**. Return the index of the **first** occurrence of \`target\`, or \`-1\` if it is not present.

Your solution must run in $O(\log n)$ time — the large tests call it many times on big arrays.

| \`a\` | \`target\` | result |
|---|---|---|
| \`[1, 2, 2, 2, 5]\` | \`2\` | \`1\` |
| \`[1, 3, 5]\` | \`4\` | \`-1\` |`,
  main: 'Main', gradedFiles: ['Solution.java'],
  files: {
    'Solution.java': r`public class Solution {
    public int firstIndexOf(int[] a, int target) {
        // TODO: binary search
        return -1;
    }
}
`,
    'Main.java': r`public class Main {
    public static void main(String[] args) {
        Solution sol = new Solution();
        System.out.println(sol.firstIndexOf(new int[]{1, 2, 2, 2, 5}, 2)); // 1
        System.out.println(sol.firstIndexOf(new int[]{1, 3, 5}, 4));       // -1
    }
}
`
  },
  tests: {
    files: {
      'Tests.java': r`public class Tests {
    static int f(int[] a, int t) { return new Solution().firstIndexOf(a, t); }

    public static void main(String[] args) {
        Grader.test("Examples", 2, () -> {
            Grader.assertEquals(1, f(new int[]{1, 2, 2, 2, 5}, 2), "firstIndexOf([1,2,2,2,5], 2)");
            Grader.assertEquals(-1, f(new int[]{1, 3, 5}, 4), "firstIndexOf([1,3,5], 4)");
        });
        Grader.test("Edges", 2, () -> {
            Grader.assertEquals(-1, f(new int[]{}, 3), "empty array");
            Grader.assertEquals(0, f(new int[]{4, 4, 4}, 4), "all equal");
            Grader.assertEquals(2, f(new int[]{1, 2, 9}, 9), "last element");
            Grader.assertEquals(-1, f(new int[]{5, 6}, 1), "smaller than everything");
            Grader.assertEquals(-1, f(new int[]{5, 6}, 7), "larger than everything");
        });
        Grader.test("Fast on large arrays", 4, 3000, () -> {
            int n = 2_000_000;
            int[] a = new int[n];
            for (int i = 0; i < n; i++) a[i] = i / 4; // each value repeated 4 times
            for (int q = 0; q < 200_000; q++) {
                int t = (q * 7919) % (n / 4);
                int got = f(a, t);
                if (got != t * 4) Grader.fail("firstIndexOf(a, " + t + ") should be " + (t * 4) + " but was " + got);
            }
            Grader.assertEquals(-1, f(a, n), "missing value");
        });
    }
}
`
    }
  },
  solution: {
    'Solution.java': r`public class Solution {
    public int firstIndexOf(int[] a, int target) {
        int lo = 0, hi = a.length - 1, ans = -1;
        while (lo <= hi) {
            int mid = lo + (hi - lo) / 2;
            if (a[mid] >= target) {
                if (a[mid] == target) ans = mid;
                hi = mid - 1;
            } else {
                lo = mid + 1;
            }
        }
        return ans;
    }
}
`
  }
});

C.push({
  id: 'sum-average-io', title: 'Sum and average (input/output)', topic: 'Basics', type: 'code', language: 'java', points: 5,
  prompt: r`Write a program in **Main.java** that reads integers from standard input until the input ends, then prints two lines:

\`\`\`
Sum: <sum>
Average: <average to 2 decimal places>
\`\`\`

If there are no numbers, print \`Sum: 0\` and \`Average: 0.00\`. This question is graded by comparing output — click **stdin** next to Run to try your own input.`,
  main: 'Main',
  files: {
    'Main.java': r`import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        // TODO: read with in.hasNextInt() / in.nextInt()
    }
}
`
  },
  tests: [
    { name: 'Three numbers', points: 2, input: '1 2 4', expected: 'Sum: 7\nAverage: 2.33' },
    { name: 'One per line', points: 1, input: '10\n20\n', expected: 'Sum: 30\nAverage: 15.00' },
    { name: 'Negative numbers', points: 1, input: '-5 5 -3', expected: 'Sum: -3\nAverage: -1.00' },
    { name: 'No input (hidden)', points: 1, input: '', expected: 'Sum: 0\nAverage: 0.00', hidden: true }
  ],
  solution: {
    'Main.java': r`import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        long sum = 0;
        int count = 0;
        while (in.hasNextInt()) {
            sum += in.nextInt();
            count++;
        }
        System.out.println("Sum: " + sum);
        System.out.printf("Average: %.2f%n", count == 0 ? 0.0 : (double) sum / count);
    }
}
`
  }
});

// ---------------------------------------------------------------- Part D
D.push({
  id: 'bst-vs-hashmap', title: 'TreeMap or HashMap?', topic: 'Maps', type: 'essay', mode: 'save', points: 8, rows: 9,
  prompt: r`You are storing student records keyed by ID. Describe **one** situation where you would choose a \`TreeMap\` over a \`HashMap\`, and **one** where you would choose a \`HashMap\`. Give the time complexity of \`get\` for each.`,
  placeholder: 'Write 4–6 sentences…',
  referenceAnswer: r`- **TreeMap** (balanced BST, red-black tree): choose it when you need keys in **sorted order** — e.g. printing students by ID, or range queries such as \`subMap(1000, 2000)\`, \`floorKey\`, \`ceilingKey\`. \`get\` is $O(\log n)$ worst case.
- **HashMap**: choose it when you only need fast lookup by exact key and order does not matter — e.g. finding a record by ID during check-in. \`get\` is $O(1)$ on average ($O(n)$ worst case with many collisions).`
});

const out = path.join(__dirname, 'Practice Test 1 - Data Structures (Java).json');
// String.raw keeps the backslash in \` — turn those back into plain backticks for markdown.
fs.writeFileSync(out, JSON.stringify(bank, (k, v) => (typeof v === 'string' ? v.split('\\`').join('`') : v), 2));
const all = bank.sections.flatMap(s => s.questions);
console.log(`Wrote ${out}\n${all.length} questions, ${all.reduce((s, q) => s + q.points, 0)} points`);
