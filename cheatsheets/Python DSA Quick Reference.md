# Python DSA Quick Reference

## Lists
```python
a = [3, 1, 2]
a.append(x); a.insert(i, x); a.pop(); a.pop(i); a.remove(x)
a[i]; a[-1]; a[lo:hi]; a[::-1]; len(a); x in a; a.index(x)
a.sort(); sorted(a, key=lambda v: -v); a.reverse(); min(a); max(a); sum(a)
[v * 2 for v in a if v > 0]
grid = [[0] * cols for _ in range(rows)]
```

## Strings
```python
s[i]; s[lo:hi]; len(s); s.find("x"); s.split(); " ".join(parts)
s.strip(); s.lower(); s.isdigit(); s.isalpha(); ord(c) - ord('a'); chr(97)
f"{name}: {score:.2f}"
```

## Stacks, Queues & Heaps
```python
stack = []; stack.append(x); stack.pop(); stack[-1]
from collections import deque
q = deque(); q.append(x); q.popleft(); q.appendleft(x)
import heapq
h = []; heapq.heappush(h, x); heapq.heappop(h); h[0]      # min-heap
heapq.heappush(h, -x)                                       # max-heap trick
heapq.heapify(a); heapq.nsmallest(k, a)
```

## Dicts & Sets
```python
d = {}; d[k] = v; d.get(k, 0); k in d; del d[k]
for k, v in d.items(): ...
from collections import Counter, defaultdict
Counter("hello").most_common(2); g = defaultdict(list); g[u].append(v)
s = set(); s.add(x); s.discard(x); a | b; a & b; a - b
```

## Trees & Graphs
```python
from collections import deque
def bfs(adj, src):
    seen = {src}; q = deque([src])
    while q:
        u = q.popleft()
        for v in adj[u]:
            if v not in seen:
                seen.add(v); q.append(v)
    return seen
```
Traversals: pre-order (node, L, R), in-order (L, node, R), post-order (L, R, node).

## Big-O
| Operation | Time |
|---|---|
| list index / append / pop() | O(1) |
| list insert / pop(0) / `in` | O(n) |
| dict / set get, add, `in` | O(1) average |
| heappush / heappop | O(log n) |
| deque append / popleft | O(1) |
| sort | O(n log n) |
