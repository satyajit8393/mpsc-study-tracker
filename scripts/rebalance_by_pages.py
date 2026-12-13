# -*- coding: utf-8 -*-
"""
Rebalance Phase A's (+ Phase A Extension's) per-day chapter assignment by
PAGE COUNT instead of chapter COUNT, within each subject's own existing
day-slots (same dates, same weekday-subject rotation -- only WHICH of that
subject's chapters land on which of its own days changes).

Chapters without a known pageCount (reference books not downloaded, CSAT
topics, a few OCR-unmatched ones) fall back to that subject's average
pageCount among its matched chapters, clearly flagged in the report -- not
silently treated as 0.

Writes the rebalanced chapterRefs (and a regenerated `task` summary string)
back into schedule-2027.json. schedule-2028.json's Backup Cycle reuses a
condensed subset and is left alone (out of scope here; same technique
applies if wanted later).
"""
import json

PHASES_TO_REBALANCE = {
    "PHASE A - NCERT FIRST READING (R1)",
    "PHASE A EXTENSION - Class 11-12 NCERT Catch-up (added 2026-12-01)",
}

with open("../src/data/chapters.json", encoding="utf-8") as f:
    chapters = json.load(f)
pagecount_of = {c["id"]: c.get("pageCount") for c in chapters}

with open("../src/data/schedule-2027.json", encoding="utf-8") as f:
    schedule = json.load(f)

# Group rows-with-chapterRefs by (phase, subject), preserving original date order.
groups = {}
order = []
for row in schedule:
    if row["phase"] not in PHASES_TO_REBALANCE:
        continue
    if not row.get("chapterRefs"):
        continue
    key = (row["phase"], row["subject"])
    if key not in groups:
        groups[key] = []
        order.append(key)
    groups[key].append(row)

report_lines = []
fallback_used = {}

def best_partition(pages, k):
    """Partition `pages` (list of ints, in order) into exactly k contiguous
    groups minimizing the maximum group sum. Returns list of k index-ranges
    (start, end_exclusive). Small n/k, so O(n^2 k) DP is instant."""
    n = len(pages)
    k = min(k, n) if n > 0 else 0
    if k == 0:
        return []
    prefix = [0] * (n + 1)
    for i, p in enumerate(pages):
        prefix[i + 1] = prefix[i] + p

    INF = float("inf")
    # dp[j][i] = best (min max-subsum) partitioning first i items into j groups
    dp = [[INF] * (n + 1) for _ in range(k + 1)]
    parent = [[0] * (n + 1) for _ in range(k + 1)]
    dp[0][0] = 0
    for j in range(1, k + 1):
        for i in range(j, n + 1):
            for m in range(j - 1, i):
                cand = max(dp[j - 1][m], prefix[i] - prefix[m])
                if cand < dp[j][i]:
                    dp[j][i] = cand
                    parent[j][i] = m
    # reconstruct
    cuts = [n]
    i, j = n, k
    while j > 0:
        m = parent[j][i]
        cuts.append(m)
        i, j = m, j - 1
    cuts.reverse()
    ranges = [(cuts[idx], cuts[idx + 1]) for idx in range(k)]
    return ranges


for key in order:
    phase, subject = key
    rows = groups[key]
    k = len(rows)

    # Flatten this subject's chapters across its own day-slots, in original
    # curriculum order (the order they already appear in, across rows/dates).
    flat_refs = []
    for row in rows:
        flat_refs.extend(row["chapterRefs"])

    pages = []
    missing_ids = []
    for ref in flat_refs:
        pc = pagecount_of.get(ref["id"])
        if pc:
            pages.append(pc)
        else:
            pages.append(None)
            missing_ids.append(ref["id"])

    known = [p for p in pages if p]
    avg = round(sum(known) / len(known)) if known else 6  # last-resort global fallback
    if missing_ids:
        fallback_used.setdefault(subject, 0)
        fallback_used[subject] += len(missing_ids)
    pages = [p if p else avg for p in pages]

    before_totals = []
    cursor = 0
    for row in rows:
        n = len(row["chapterRefs"])
        before_totals.append(sum(pages[cursor:cursor + n]))
        cursor += n

    ranges = best_partition(pages, k)
    after_totals = [sum(pages[s:e]) for (s, e) in ranges]

    before_var = max(before_totals) - min(before_totals) if before_totals else 0
    after_var = max(after_totals) - min(after_totals) if after_totals else 0
    report_lines.append(
        f"{subject:10s} ({phase[:20]:20s}) slots={k:2d} chapters={len(flat_refs):3d} "
        f"| before: min={min(before_totals):3d} max={max(before_totals):3d} spread={before_var:3d} "
        f"| after: min={min(after_totals):3d} max={max(after_totals):3d} spread={after_var:3d}"
    )

    # Write the new grouping back into each row's chapterRefs + task text.
    r_tag = "R1"
    for row, (s, e) in zip(rows, ranges):
        new_refs = flat_refs[s:e]
        row["chapterRefs"] = new_refs
        parts = [f"{r['book']} Ch.{r['chapterNo']}: {r['title']}"
                 + (f" [{r['marker']}]" if r.get("marker") else "")
                 for r in new_refs]
        row["task"] = f"{r_tag}: " + "; ".join(parts)

with open("../src/data/schedule-2027.json", "w", encoding="utf-8") as f:
    json.dump(schedule, f, ensure_ascii=False, indent=2)

print("Page-count rebalancing report (per-day total pages, before vs after):\n")
for line in report_lines:
    print(line)

print("\nFallback average pageCount used (no real source) for:")
for subj, n in fallback_used.items():
    print(f"   {subj}: {n} chapter-instances")
