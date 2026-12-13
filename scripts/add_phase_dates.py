# -*- coding: utf-8 -*-
"""
Append each phase's date range directly into its heading text in the
Calendar PDF, one page at a time with a render-check after each edit
(same safe convention used throughout this project after a prior batch-
automation pass caused real corruption).
"""
import fitz

PATH = "../../MPSC_Daily_Reading_Calendar.pdf"
OUT_CHECK_DIR = "."

# (0-indexed page, exact heading text as it appears, date range to append)
EDITS = [
    (1,  "PHASE A - NCERT FIRST READING (R1)", "(01 Dec 2026 - 18 Jul 2027)"),
    (11, "PHASE A EXTENSION - Class 11-12 NCERT Catch-up (added 2026-12-01)", "(22 Mar 2027 - 18 Jul 2027)"),
    (20, "PHASE B - ADVANCED BOOKS + START MAINS WRITING", "(19 Jul 2027 - 10 Oct 2027)"),
    (26, "PHASE C - NCERT SECOND READING (R2)", "(11 Oct 2027 - 05 Dec 2027)"),
    (34, "PHASE D - THIRD READING (R3) + SECTIONAL MOCKS", "(06 Dec 2027 - 02 Jan 2028)"),
    (38, "PHASE E - MAINS ANSWER WRITING WINDOW", "(03 Jan 2028 - 12 Mar 2028)"),
    (43, "PHASE F - INTERVIEW PREPARATION", "(13 Mar 2028 - 09 Apr 2028)"),
]

doc = fitz.open(PATH)

for page_idx, heading_text, date_range in EDITS:
    page = doc[page_idx]
    found = page.search_for(heading_text)
    if not found:
        print(f"!! page {page_idx+1}: heading not found verbatim: {heading_text!r}")
        continue
    rect = found[0]

    # Find the font size/color used for this heading by inspecting the text
    # dict, so the appended date matches styling.
    info = page.get_text("dict")
    font_size = 14
    color = (0.12, 0.23, 0.38)  # fallback navy
    fontname = "helv"
    bold = True
    for block in info["blocks"]:
        for line in block.get("lines", []):
            for span in line.get("spans", []):
                if heading_text[:20] in span["text"] or span["text"] in heading_text:
                    font_size = span["size"]
                    fontname = span["font"]
                    c = span["color"]
                    color = ((c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255)
                    break

    new_text = f"{heading_text}  {date_range}"

    # Redact just the heading's own rectangle (widen to the right so the
    # longer replacement text has room) and reinsert as one text line.
    wide_rect = fitz.Rect(rect.x0, rect.y0, min(rect.x1 + 260, page.rect.width - 20), rect.y1)
    page.add_redact_annot(wide_rect, fill=(1, 1, 1))
    page.apply_redactions()

    try:
        page.insert_text(
            (rect.x0, rect.y1 - 2),
            new_text,
            fontsize=font_size,
            fontname="helv",
            color=color,
        )
    except Exception as e:
        print(f"!! page {page_idx+1}: insert failed: {e}")
        continue

    # Render and save a check image for this page only.
    pix = page.get_pixmap(dpi=150)
    pix.save(f"{OUT_CHECK_DIR}/phase_check_p{page_idx+1}.png")
    print(f"OK page {page_idx+1}: {new_text!r}")

doc.save(PATH + ".tmp", garbage=4, deflate=True)
print("\nSaved.", len(doc), "pages total.")
