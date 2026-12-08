# Heaps & Priority Queues

A **binary heap** is a *complete* binary tree stored in an array that satisfies the **heap property**:

- **Min-heap:** every parent ≤ its children → the minimum is at the root.
- **Max-heap:** every parent ≥ its children → the maximum is at the root.

## Array layout (root at index 0)

| Relation | Index |
|---|---|
| parent of `i` | `(i - 1) / 2` |
| left child | `2i + 1` |
| right child | `2i + 2` |

## Costs

| Operation | Time |
|---|---|
| `peek` | $O(1)$ |
| `add` (percolate up) | $O(\log n)$ |
| `poll` (percolate down) | $O(\log n)$ |
| build heap from $n$ items | $O(n)$ |

Height of a complete tree with $n$ nodes: $h = \lfloor \log_2 n \rfloor$.

## Java's `PriorityQueue`

```java
PriorityQueue<Integer> min = new PriorityQueue<>();                          // min-heap
PriorityQueue<Integer> max = new PriorityQueue<>(Comparator.reverseOrder()); // max-heap
max.add(5);
int top = max.poll();
```

> **Top-k trick:** keep a *min*-heap of size $k$. For each item, `add` it, and if the size exceeds $k$, `poll`. That's $O(n \log k)$.
