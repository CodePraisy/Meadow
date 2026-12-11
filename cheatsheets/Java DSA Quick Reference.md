# Java DSA Quick Reference

## Lists
```java
List<Integer> a = new ArrayList<>();     // O(1) get/set, amortized O(1) add at end
List<Integer> l = new LinkedList<>();    // O(1) add/remove at ends
a.add(x); a.add(i, x); a.get(i); a.set(i, x);
a.remove(i);            // by index   a.remove(Integer.valueOf(x)) // by value
a.size(); a.isEmpty(); a.contains(x); a.indexOf(x); a.clear();
for (int v : a) { ... }
Collections.sort(a); Collections.reverse(a); Collections.max(a);
List<Integer> b = List.of(1, 2, 3);     // immutable
```

## Arrays
```java
int[] arr = new int[n];  int[] b = {3, 1, 2};
arr.length;  Arrays.sort(arr);  Arrays.fill(arr, -1);
Arrays.toString(arr);  Arrays.copyOf(arr, newLen);  Arrays.copyOfRange(arr, lo, hi);
Arrays.binarySearch(arr, key);   // arr must be sorted
int[][] grid = new int[rows][cols];
```

## Strings
```java
s.length(); s.charAt(i); s.substring(lo, hi); s.indexOf("x");
s.equals(t); s.compareTo(t); s.isEmpty(); s.contains("x");
s.split(" "); s.trim(); s.toLowerCase(); s.toCharArray();
String.valueOf(42); Integer.parseInt("42");
StringBuilder sb = new StringBuilder();
sb.append(x); sb.insert(0, x); sb.reverse(); sb.toString(); sb.setLength(0);
Character.isDigit(c); Character.isLetter(c); c - 'a';
```

## Stacks & Queues
```java
Deque<Integer> st = new ArrayDeque<>();  // stack
st.push(x); st.pop(); st.peek(); st.isEmpty();
Queue<Integer> q = new ArrayDeque<>();   // queue (FIFO)
q.offer(x); q.poll(); q.peek();          // poll/peek return null when empty
Deque<Integer> d = new ArrayDeque<>();
d.offerFirst(x); d.offerLast(x); d.pollFirst(); d.pollLast(); d.peekFirst(); d.peekLast();
```

## Heaps
```java
PriorityQueue<Integer> min = new PriorityQueue<>();                 // min-heap
PriorityQueue<Integer> max = new PriorityQueue<>(Comparator.reverseOrder());
PriorityQueue<int[]> pq = new PriorityQueue<>((x, y) -> x[0] - y[0]);
pq.offer(x); pq.poll(); pq.peek(); pq.size();   // offer/poll O(log n), peek O(1)
```
Array heap, index i: parent `(i-1)/2`, children `2i+1`, `2i+2`.

## Maps & Sets
```java
Map<String, Integer> m = new HashMap<>();   // O(1) average
m.put(k, v); m.get(k); m.getOrDefault(k, 0); m.containsKey(k); m.remove(k);
m.merge(k, 1, Integer::sum);                // count
for (Map.Entry<String, Integer> e : m.entrySet()) { e.getKey(); e.getValue(); }
m.keySet(); m.values();
TreeMap<Integer, String> t = new TreeMap<>(); // sorted, O(log n)
t.firstKey(); t.lastKey(); t.floorKey(x); t.ceilingKey(x);
Set<Integer> s = new HashSet<>();  s.add(x); s.contains(x); s.remove(x);
TreeSet<Integer> ts = new TreeSet<>();  ts.first(); ts.floor(x); ts.ceiling(x);
```

## Trees & Graphs
```java
class Node { int val; Node left, right; Node(int v) { val = v; } }
int height(Node n) { return n == null ? -1 : 1 + Math.max(height(n.left), height(n.right)); }
// BFS
Queue<Integer> q = new ArrayDeque<>(); boolean[] seen = new boolean[n];
q.offer(src); seen[src] = true;
while (!q.isEmpty()) { int u = q.poll(); for (int v : adj.get(u)) if (!seen[v]) { seen[v] = true; q.offer(v); } }
List<List<Integer>> adj = new ArrayList<>();  // adjacency list
```
Traversals: pre-order (node, L, R), in-order (L, node, R: sorted for a BST), post-order (L, R, node).

## Big-O
| Structure | Access | Search | Insert | Delete |
|---|---|---|---|---|
| Array / ArrayList | O(1) | O(n) | O(n) (end: O(1)*) | O(n) |
| LinkedList | O(n) | O(n) | O(1) at ends | O(1) at ends |
| HashMap / HashSet | — | O(1)* | O(1)* | O(1)* |
| TreeMap / TreeSet | — | O(log n) | O(log n) | O(log n) |
| Binary heap | min O(1) | O(n) | O(log n) | O(log n) |
| Balanced BST | O(log n) | O(log n) | O(log n) | O(log n) |

\* average / amortized.

| Algorithm | Time | Notes |
|---|---|---|
| Binary search | O(log n) | sorted input |
| Merge sort | O(n log n) | stable, O(n) extra space |
| Quick sort | O(n log n) avg, O(n²) worst | in place |
| Insertion / selection / bubble | O(n²) | insertion is O(n) on sorted input |
| Heap sort | O(n log n) | in place |
| BFS / DFS | O(V + E) | |
| Dijkstra (heap) | O((V + E) log V) | no negative edges |

Common sums: 1 + 2 + … + n = n(n+1)/2; 1 + 2 + 4 + … + 2ᵏ = 2ᵏ⁺¹ − 1.
