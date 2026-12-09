# Java Quick Reference

## Math

| Method | Description |
|---|---|
| `static int abs(int a)` | Returns the absolute value of `a`. |
| `static int max(int a, int b)` | Returns the greater of the two values. |
| `static int min(int a, int b)` | Returns the lesser of the two values. |
| `static double pow(double a, double b)` | Returns `a` raised to the power of `b`. |
| `static long round(double a)` | Returns `a` rounded to the nearest integer. |
| `static double sqrt(double a)` | Returns the square root of `a`. |

*This list is not complete; you may use methods not listed here.*

## Integer

| Method | Description |
|---|---|
| `static int parseInt(String s)` | Turns `"42"` into `42`. |
| `static String toString(int i)` | Turns `42` into `"42"`. |
| `Integer.MAX_VALUE`, `Integer.MIN_VALUE` | The largest and smallest `int`. |
| `int compareTo(Integer other)` | Negative, zero or positive. |

## Object

| Method | Description |
|---|---|
| `boolean equals(Object o)` | True when the two objects are equal. |
| `int hashCode()` | A hash code consistent with `equals`. |
| `String toString()` | A text version of the object. |

## String

| Method | Description |
|---|---|
| `int length()` | Number of characters. |
| `char charAt(int i)` | The character at index `i`. |
| `String substring(int from, int to)` | Characters `from` up to (not including) `to`. |
| `int indexOf(String s)` | First index of `s`, or `-1`. |
| `boolean equals(Object o)` | Same characters? (Don't use `==`.) |
| `String[] split(String regex)` | Splits around matches, e.g. `split(" ")`. |
| `String trim()` | Without leading and trailing spaces. |

## Collections

| Method | Description |
|---|---|
| `static void sort(List<T> list)` | Sorts the list in natural order. |
| `static void reverse(List<?> list)` | Reverses the list. |
| `static T max(Collection<T> c)` | The largest element. |

## ArrayList<E>

| Method | Description |
|---|---|
| `boolean add(E e)` | Adds to the end. |
| `void add(int i, E e)` | Inserts at index `i`. |
| `E get(int i)` | The element at index `i`. |
| `E set(int i, E e)` | Replaces index `i`, returns the old one. |
| `E remove(int i)` | Removes index `i` and returns it. |
| `int size()` | Number of elements. |
| `boolean contains(Object o)` | True if `o` is in the list. |

## LinkedList<E>

| Method | Description |
|---|---|
| `void addFirst(E e)`, `void addLast(E e)` | Adds at either end. |
| `E removeFirst()`, `E removeLast()` | Removes from either end. |
| `E getFirst()`, `E getLast()` | Looks at either end. |

## Stack<E>

| Method | Description |
|---|---|
| `E push(E e)` | Puts `e` on top. |
| `E pop()` | Removes and returns the top. |
| `E peek()` | Returns the top without removing it. |
| `boolean isEmpty()` | True when empty. |

## Queue<E>

| Method | Description |
|---|---|
| `boolean offer(E e)` | Adds to the back. |
| `E poll()` | Removes and returns the front, or `null`. |
| `E peek()` | The front, or `null`. |

## PriorityQueue<E>

| Method | Description |
|---|---|
| `boolean offer(E e)` | Adds `e`. |
| `E poll()` | Removes and returns the smallest. |
| `E peek()` | The smallest, without removing it. |
| `new PriorityQueue<>(Collections.reverseOrder())` | Largest first instead. |

## HashSet<E>

| Method | Description |
|---|---|
| `boolean add(E e)` | False if it was already there. |
| `boolean contains(Object o)` | Membership test. |
| `boolean remove(Object o)` | Removes `o`. |

## HashMap<K, V>

| Method | Description |
|---|---|
| `V put(K key, V value)` | Sets the value for `key`. |
| `V get(Object key)` | The value, or `null`. |
| `V getOrDefault(Object key, V d)` | The value, or `d`. |
| `boolean containsKey(Object key)` | Is the key there? |
| `Set<K> keySet()` | All keys. |
