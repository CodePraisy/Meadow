The graph shows three running times, $T(n)$, for inputs of size $n$. **Which curve grows fastest** as $n$ gets large?

Hover over a curve to read its values, or click to save a point.

```graph
{
  "title": "Running Time vs. Input Size",
  "showEquations": false,
  "functions": [
    { "expr": "x", "domain": [0.5, 8] },
    { "expr": "x*log(x)/log(2)", "domain": [0.5, 8] },
    { "expr": "x^2", "domain": [0.5, 8] }
  ],
  "xLabel": "n", "yLabel": "T(n)",
  "x": [0, 8], "y": [0, 30]
}
```
