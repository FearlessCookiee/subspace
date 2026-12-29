from selfagent.checks import check_rewrite, scrub

T = "🔴 Needs you: 2 red, 1 yellow\n✅ Fixed by itself: 1"

def test_same_numbers_pass():
    ok, _ = check_rewrite(T, "🔴 Two things... 2 red and 1 yellow wait\n✅ I fixed 1 myself", [])
    assert ok

def test_changed_number_rejected():
    ok, why = check_rewrite(T, "🔴 3 red, 1 yellow\n✅ Fixed 1", [])
    assert not ok and "numbers" in why

def test_new_name_rejected():
    ok, why = check_rewrite(T, "🔴 2 red, 1 yellow at Shop\n✅ Fixed 1", ["Shop"])
    assert not ok

def test_line_count():
    ok, _ = check_rewrite(T, "🔴 2 red 1 yellow, fixed 1", [])
    assert not ok

def test_scrub():
    assert "[hidden]" in scrub("key sk-abcdefghijklmnopqrstuvwx here")
