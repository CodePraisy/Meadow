# Big-O Cheat Sheet

| Structure | Access | Search | Insert | Delete |
|---|---|---|---|---|
| Array / ArrayList | $O(1)$ | $O(n)$ | $O(n)$ (amortised $O(1)$ at end) | $O(n)$ |
| LinkedList | $O(n)$ | $O(n)$ | $O(1)$ at ends | $O(1)$ at ends |
| HashMap | – | $O(1)$ avg | $O(1)$ avg | $O(1)$ avg |
| TreeMap (red-black) | – | $O(\log n)$ | $O(\log n)$ | $O(\log n)$ |
| Binary heap | $O(1)$ min/max | $O(n)$ | $O(\log n)$ | $O(\log n)$ |

Growth order: $1 < \log n < n < n \log n < n^2 < 2^n < n!$
