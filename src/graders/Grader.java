import java.io.ByteArrayOutputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;

/**
 * Meadow test helper. Automatically copied next to your tests when grading.
 *
 * Usage (in tests/Tests.java):
 *   public class Tests {
 *     public static void main(String[] args) {
 *       Grader.test("Small test", 5, () -> {
 *         Grader.assertEquals(3, new Solution().add(1, 2));
 *       });
 *     }
 *   }
 */
public final class Grader {
    private static final PrintStream REAL_OUT = System.out;
    private static long defaultTimeoutMs = 5000;

    private Grader() {}

    @FunctionalInterface
    public interface Check { void run() throws Throwable; }

    @FunctionalInterface
    public interface Partial { double run() throws Throwable; }

    /** Thrown by the assert helpers. */
    public static final class Failure extends RuntimeException {
        public Failure(String msg) { super(msg); }
    }

    public static void setTimeout(long millis) { defaultTimeoutMs = millis; }

    /** All-or-nothing test worth {@code points}. */
    public static void test(String name, double points, Check check) {
        runTest(name, points, defaultTimeoutMs, () -> { check.run(); return 1.0; });
    }

    public static void test(String name, double points, long timeoutMs, Check check) {
        runTest(name, points, timeoutMs, () -> { check.run(); return 1.0; });
    }

    /** Partial credit: the lambda returns a fraction between 0 and 1. */
    public static void partial(String name, double points, Partial check) {
        runTest(name, points, defaultTimeoutMs, check);
    }

    private static void runTest(String name, double points, long timeoutMs, Partial check) {
        ByteArrayOutputStream buf = new ByteArrayOutputStream();
        PrintStream cap = new PrintStream(buf, true, StandardCharsets.UTF_8);
        PrintStream prevOut = System.out, prevErr = System.err;
        final Throwable[] err = new Throwable[1];
        final double[] frac = {0};
        Thread t = new Thread(null, () -> {
            try { frac[0] = check.run(); } catch (Throwable e) { err[0] = e; }
        }, "meadow-test", 256L * 1024 * 1024);
        t.setDaemon(true);
        System.setOut(cap);
        System.setErr(cap);
        long start = System.nanoTime();
        t.start();
        try { t.join(timeoutMs); } catch (InterruptedException ignored) {}
        boolean timedOut = t.isAlive();
        if (timedOut) {
            t.interrupt();
            // A runaway thread keeps spinning; give later tests a short leash so grading finishes quickly.
            defaultTimeoutMs = Math.min(defaultTimeoutMs, 1500);
        }
        System.setOut(prevOut);
        System.setErr(prevErr);
        long ms = (System.nanoTime() - start) / 1_000_000;

        double f = Math.max(0, Math.min(1, frac[0]));
        boolean passed;
        String message;
        if (timedOut) { passed = false; f = 0; message = "Timed out after " + timeoutMs + " ms (infinite loop or too slow?)"; }
        else if (err[0] != null) { passed = false; f = 0; message = describe(err[0]); }
        else { passed = f >= 0.9999; message = passed ? "" : String.format("Partial credit: %.0f%%", f * 100); }
        emit(name, points * f, points, passed, message, buf.toString(StandardCharsets.UTF_8), ms);
    }

    private static String describe(Throwable e) {
        if (e instanceof Failure || e instanceof AssertionError) return e.getMessage() == null ? "Assertion failed" : e.getMessage();
        StringBuilder sb = new StringBuilder();
        sb.append(e.getClass().getName());
        if (e.getMessage() != null) sb.append(": ").append(e.getMessage());
        if (e instanceof StackOverflowError) sb.append(" (infinite recursion?)");
        int shown = 0;
        for (StackTraceElement el : e.getStackTrace()) {
            String c = el.getClassName();
            if (c.startsWith("Grader") || c.startsWith("java.") || c.startsWith("jdk.") || c.startsWith("sun.")) continue;
            sb.append("\n    at ").append(el);
            if (++shown >= 6) break;
        }
        return sb.toString();
    }

    private static void emit(String name, double points, double max, boolean passed, String message, String output, long ms) {
        String json = "{\"name\":" + q(name) + ",\"points\":" + num(points) + ",\"maxPoints\":" + num(max)
                + ",\"passed\":" + passed + ",\"message\":" + q(message) + ",\"output\":" + q(output) + ",\"ms\":" + ms + "}";
        REAL_OUT.println("##MEADOW##" + json);
        REAL_OUT.flush();
    }

    private static String num(double d) {
        if (d == Math.rint(d)) return Long.toString((long) d);
        return Double.toString(Math.round(d * 1000) / 1000.0);
    }

    private static String q(String s) {
        if (s == null) return "\"\"";
        StringBuilder sb = new StringBuilder("\"");
        for (char c : s.toCharArray()) {
            switch (c) {
                case '"': sb.append("\\\""); break;
                case '\\': sb.append("\\\\"); break;
                case '\n': sb.append("\\n"); break;
                case '\r': break;
                case '\t': sb.append("\\t"); break;
                default:
                    if (c < 0x20) sb.append(String.format("\\u%04x", (int) c));
                    else sb.append(c);
            }
        }
        return sb.append('"').toString();
    }

    // ---------- assertions ----------

    public static void fail(String message) { throw new Failure(message); }

    public static void assertTrue(boolean cond, String message) { if (!cond) fail(message); }

    public static void assertFalse(boolean cond, String message) { if (cond) fail(message); }

    public static void assertNotNull(Object o, String message) { if (o == null) fail(message); }

    public static void assertEquals(Object expected, Object actual) { assertEquals(expected, actual, null); }

    public static void assertEquals(Object expected, Object actual, String message) {
        if (!Objects.equals(expected, actual)) {
            String m = "Expected " + show(expected) + " but got " + show(actual);
            fail(message == null ? m : message + "\n" + m);
        }
    }

    public static void assertClose(double expected, double actual, double tolerance) {
        if (Double.isNaN(actual) || Math.abs(expected - actual) > tolerance)
            fail("Expected " + expected + " (±" + tolerance + ") but got " + actual);
    }

    public static void assertArrayEquals(int[] expected, int[] actual) {
        if (!Arrays.equals(expected, actual)) fail("Expected " + Arrays.toString(expected) + " but got " + Arrays.toString(actual));
    }

    public static void assertArrayEquals(Object[] expected, Object[] actual) {
        if (!Arrays.deepEquals(expected, actual)) fail("Expected " + Arrays.deepToString(expected) + " but got " + Arrays.deepToString(actual));
    }

    /** Same elements (with duplicates) in any order. */
    public static void assertSameElements(Collection<?> expected, Collection<?> actual) {
        if (actual == null) fail("Expected " + show(expected) + " (any order) but got null");
        Map<Object, Integer> a = counts(expected), b = counts(actual);
        if (!a.equals(b)) fail("Expected " + show(expected) + " (any order) but got " + show(actual));
    }

    private static Map<Object, Integer> counts(Collection<?> c) {
        Map<Object, Integer> m = new HashMap<>();
        for (Object o : c) m.merge(o, 1, Integer::sum);
        return m;
    }

    public static <T extends Throwable> T assertThrows(Class<T> type, Check code) {
        try {
            code.run();
        } catch (Throwable e) {
            if (type.isInstance(e)) return type.cast(e);
            fail("Expected " + type.getSimpleName() + " but " + e.getClass().getSimpleName() + " was thrown");
        }
        fail("Expected " + type.getSimpleName() + " to be thrown, but nothing was thrown");
        return null;
    }

    /** Fails if a student source file contains any of the given snippets (e.g. banned methods). */
    public static void assertSourceDoesNotContain(String file, String... banned) {
        String src;
        try { src = Files.readString(Path.of(file)); } catch (Exception e) { fail("Could not read " + file); return; }
        String noComments = src.replaceAll("(?s)/\\*.*?\\*/", "").replaceAll("//[^\\n]*", "");
        for (String b : banned) if (noComments.contains(b)) fail(file + " must not use " + b);
    }

    private static String show(Object o) {
        if (o == null) return "null";
        if (o instanceof String) return "\"" + o + "\"";
        if (o instanceof int[]) return Arrays.toString((int[]) o);
        if (o instanceof Object[]) return Arrays.deepToString((Object[]) o);
        String s = String.valueOf(o);
        return s.length() > 400 ? s.substring(0, 400) + "... (" + s.length() + " chars)" : s;
    }
}
