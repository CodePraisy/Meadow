import java.util.*;

// Hidden tests. Grader.java is added automatically.
public class Tests {
    static List<Integer> expectedTopK(List<Integer> nums, int k) {
        TreeSet<Integer> set = new TreeSet<>(nums);
        List<Integer> out = new ArrayList<>();
        Iterator<Integer> it = set.descendingIterator();
        for (int i = 0; i < k; i++) out.add(it.next());
        return out;
    }

    static List<Integer> randomDistinct(int n, long seed) {
        Random r = new Random(seed);
        LinkedHashSet<Integer> s = new LinkedHashSet<>();
        while (s.size() < n) s.add(r.nextInt(10 * n + 10));
        return new ArrayList<>(s);
    }

    public static void main(String[] args) {
        Grader.test("Small Test", 4, () -> {
            List<Integer> nums = new ArrayList<>(List.of(55, 0, 10, 8));
            Grader.assertSameElements(List.of(55, 10), new Solution().getLargestKNums(nums, 2));
        });

        Grader.test("Medium Test", 7, () -> {
            List<Integer> nums = randomDistinct(200, 42);
            Grader.assertSameElements(expectedTopK(nums, 25), new Solution().getLargestKNums(nums, 25));
        });

        Grader.test("Large Test", 10, () -> {
            List<Integer> nums = randomDistinct(100_000, 7);
            Grader.assertSameElements(expectedTopK(nums, 1000), new Solution().getLargestKNums(nums, 1000));
        });

        Grader.test("Edge: k = n", 5, () -> {
            List<Integer> nums = new ArrayList<>(List.of(3, 1, 2));
            Grader.assertSameElements(List.of(1, 2, 3), new Solution().getLargestKNums(nums, 3));
        });

        Grader.test("Edge: k = 0", 3, () -> {
            List<Integer> nums = new ArrayList<>(List.of(9, 4));
            List<Integer> got = new Solution().getLargestKNums(nums, 0);
            Grader.assertNotNull(got, "Returned null");
            Grader.assertTrue(got.isEmpty(), "Expected an empty list but got " + got);
        });

        Grader.test("Input list is not modified", 4, () -> {
            List<Integer> nums = new ArrayList<>(List.of(5, 1, 9, 3, 7));
            List<Integer> copy = new ArrayList<>(nums);
            new Solution().getLargestKNums(nums, 2);
            Grader.assertEquals(copy, nums, "You may not modify the list that is passed in.");
        });

        Grader.test("No built-in sorting", 4, () ->
            Grader.assertSourceDoesNotContain("Solution.java", "Collections.sort", "Arrays.sort", ".sort(", ".sorted("));
    }
}
