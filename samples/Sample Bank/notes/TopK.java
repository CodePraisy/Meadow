import java.util.*;

// Example from lecture: k largest with a size-k min-heap, O(n log k)
public class TopK {
    public static List<Integer> topK(List<Integer> nums, int k) {
        PriorityQueue<Integer> heap = new PriorityQueue<>();
        for (int x : nums) {
            heap.add(x);
            if (heap.size() > k) heap.poll();
        }
        return new ArrayList<>(heap);
    }
}
