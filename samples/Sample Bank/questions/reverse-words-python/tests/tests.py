from grader import test, assert_equal


@test("Example", 2)
def _():
    from solution import reverse_words
    assert_equal("blue is sky the", reverse_words("  the sky  is blue "))


@test("Single word", 1)
def _():
    from solution import reverse_words
    assert_equal("hello", reverse_words("hello"))


@test("Empty and blank strings", 1)
def _():
    from solution import reverse_words
    assert_equal("", reverse_words(""))
    assert_equal("", reverse_words("    "))


@test("Long sentence", 2)
def _():
    from solution import reverse_words
    words = [f"w{i}" for i in range(1000)]
    assert_equal(" ".join(reversed(words)), reverse_words("   ".join(words)))
