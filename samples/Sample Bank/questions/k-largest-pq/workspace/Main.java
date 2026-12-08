import java.util.*;

public class Main {
    public static void main(String[] args) {
        // Example from above
        Solution sol = new Solution();
        List<Integer> nums = new ArrayList<>();
        nums.add(55);
        nums.add(0);
        nums.add(10);
        nums.add(8);
        System.out.println(sol.getLargestKNums(nums, 2));
    }
}
