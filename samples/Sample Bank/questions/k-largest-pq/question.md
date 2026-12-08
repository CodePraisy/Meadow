An artist is hosting an invite-only preview party for a new album and needs your help! Out of all of their monthly listeners, they want to invite only the most devoted fans. Given a `List<Integer>` of $n$ numbers denoting the number of minutes each fan listened this year, return a `List<Integer>` of the $k$ largest values (minutes that the $k$ most devoted fans listened).

*Hint: Use a priority queue.*

**Example 1:**

> Input: `nums = [55, 0, 10, 8]`, `k = 2`
>
> Output: `[55, 10]` or `[10, 55]`
>
> Explanation: 55 and 10 are the two largest values in the input list. The order does not matter.

**You may assume:** `nums` will be non-null. All elements of `nums` will be non-negative and distinct. The number of invites will not exceed the number of listeners ($k \le n$). The order of elements in the returned list does not matter.

**Restrictions:** You may not use built-in sorting algorithms such as `Collections.sort` or `Arrays.sort`. You may not modify the list that is passed in.
