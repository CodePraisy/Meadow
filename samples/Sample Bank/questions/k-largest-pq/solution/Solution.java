import java.util.*;

public class Solution {
    public List<Integer> getLargestKNums(final List<Integer> nums, final int k) {
        PriorityQueue<Integer> queue = new PriorityQueue<>(Comparator.reverseOrder());

        for (int num : nums) {
            queue.add(num);
        }

        List<Integer> result = new ArrayList<>();

        for (int i = 0; i < k; i++) {
            result.add(queue.poll());
        }

        return result;
    }
}
