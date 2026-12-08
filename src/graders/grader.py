"""Meadow test helper. Automatically copied next to your tests when grading.

Usage (tests/tests.py):

    from grader import test, assert_equal

    @test("Small test", 5)
    def _():
        from solution import add
        assert_equal(3, add(1, 2))
"""
import io
import json
import math
import sys
import threading
import traceback

_REAL_OUT = sys.stdout
_DEFAULT_TIMEOUT = 5.0


class Failure(AssertionError):
    pass


def set_timeout(seconds):
    global _DEFAULT_TIMEOUT
    _DEFAULT_TIMEOUT = float(seconds)


def _emit(name, points, max_points, passed, message, output, ms):
    rec = {"name": name, "points": round(points, 3), "maxPoints": max_points, "passed": passed,
           "message": message, "output": output, "ms": ms}
    _REAL_OUT.write("##MEADOW##" + json.dumps(rec) + "\n")
    _REAL_OUT.flush()


def _describe(e):
    if isinstance(e, AssertionError):
        return str(e) or "Assertion failed"
    tb = traceback.extract_tb(e.__traceback__)
    frames = [f for f in tb if not f.filename.endswith("grader.py")][-6:]
    lines = [f"{type(e).__name__}: {e}"]
    if isinstance(e, RecursionError):
        lines[0] += " (infinite recursion?)"
    for f in frames:
        lines.append(f'    File "{f.filename.split("/")[-1].split(chr(92))[-1]}", line {f.lineno}, in {f.name}')
    return "\n".join(lines)


def _run(name, points, timeout, fn, partial):
    import time
    buf = io.StringIO()
    result = {}

    def target():
        try:
            result["value"] = fn()
        except BaseException as e:  # noqa: BLE001 - report everything
            result["error"] = e

    old_out, old_err = sys.stdout, sys.stderr
    sys.stdout = sys.stderr = buf
    start = time.time()
    t = threading.Thread(target=target, daemon=True)
    t.start()
    t.join(timeout)
    sys.stdout, sys.stderr = old_out, old_err
    ms = int((time.time() - start) * 1000)

    if t.is_alive():
        global _DEFAULT_TIMEOUT
        _DEFAULT_TIMEOUT = min(_DEFAULT_TIMEOUT, 1.5)
        _emit(name, 0, points, False, f"Timed out after {timeout:g} s (infinite loop or too slow?)", buf.getvalue(), ms)
    elif "error" in result:
        _emit(name, 0, points, False, _describe(result["error"]), buf.getvalue(), ms)
    else:
        frac = 1.0
        if partial:
            frac = max(0.0, min(1.0, float(result.get("value") or 0)))
        passed = frac >= 0.9999
        msg = "" if passed else f"Partial credit: {frac * 100:.0f}%"
        _emit(name, points * frac, points, passed, msg, buf.getvalue(), ms)


def test(name, points=1, timeout=None):
    """Decorator: all-or-nothing test. Runs immediately when the function is defined."""
    def deco(fn):
        _run(name, points, timeout or _DEFAULT_TIMEOUT, fn, False)
        return fn
    return deco


def partial(name, points=1, timeout=None):
    """Decorator: the function returns a fraction 0..1 of the points earned."""
    def deco(fn):
        _run(name, points, timeout or _DEFAULT_TIMEOUT, fn, True)
        return fn
    return deco


def fail(message):
    raise Failure(message)


def _show(v):
    s = repr(v)
    return s if len(s) <= 400 else s[:400] + f"... ({len(s)} chars)"


def assert_equal(expected, actual, message=None):
    if expected != actual:
        m = f"Expected {_show(expected)} but got {_show(actual)}"
        fail(f"{message}\n{m}" if message else m)


def assert_true(cond, message="Condition was false"):
    if not cond:
        fail(message)


def assert_close(expected, actual, tolerance=1e-6):
    if actual is None or math.isnan(actual) or abs(expected - actual) > tolerance:
        fail(f"Expected {expected} (±{tolerance}) but got {actual}")


def assert_same_elements(expected, actual):
    from collections import Counter
    if actual is None or Counter(expected) != Counter(actual):
        fail(f"Expected {_show(expected)} (any order) but got {_show(actual)}")


def assert_raises(exc_type, fn, *args, **kwargs):
    try:
        fn(*args, **kwargs)
    except exc_type:
        return
    except BaseException as e:  # noqa: BLE001
        fail(f"Expected {exc_type.__name__} but {type(e).__name__} was raised")
    fail(f"Expected {exc_type.__name__} to be raised, but nothing was raised")


def assert_source_does_not_contain(path, *banned):
    with open(path, encoding="utf-8") as f:
        src = "\n".join(line.split("#", 1)[0] for line in f.read().splitlines())
    for b in banned:
        if b in src:
            fail(f"{path} must not use {b}")
