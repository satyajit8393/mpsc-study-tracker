# -*- coding: utf-8 -*-
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle

styles = getSampleStyleSheet()
h1 = ParagraphStyle('H1', parent=styles['Title'], fontSize=16, textColor=colors.HexColor('#1F3864'))
h2 = ParagraphStyle('H2', parent=styles['Heading2'], textColor=colors.HexColor('#1F3864'), spaceBefore=10, spaceAfter=4)
normal = styles['Normal']
warn = ParagraphStyle('Warn', parent=styles['Normal'], textColor=colors.HexColor('#B00020'), fontSize=10)

def build(path):
    doc = SimpleDocTemplate(path, pagesize=A4, topMargin=18*mm, bottomMargin=16*mm, leftMargin=16*mm, rightMargin=16*mm)
    story = []
    story.append(Paragraph("MAHARASHTRA STATE BOARD CONTENT &mdash; VERIFICATION STATUS", h1))
    story.append(Spacer(1, 6))
    story.append(Paragraph(
        "Added 2026-12-03. Every &quot;SB&quot; / &quot;St.Bd&quot; (Maharashtra State Board) chapter reference in this "
        "document was originally added by an earlier pass WITHOUT the actual Balbharati textbooks ever being "
        "downloaded &mdash; the chapter titles were approximated, not sourced from a real book. Six real Balbharati "
        "books (Class 8/9/10 Geography and History/Civics/Political Science, English medium, from the official "
        "books.ebalbharati.in portal) have now been downloaded and checked against these entries. Full details and "
        "the exact source files are in D:\\MPSC\\NCERT Books\\English\\Maharashtra State Board (Balbharati)\\README.md.",
        normal))
    story.append(Spacer(1, 10))

    story.append(Paragraph("CONFIRMED REAL (topic verified present in the actual book)", h2))
    cell = ParagraphStyle('Cell', parent=styles['Normal'], fontSize=8.5, leading=11)
    hdr = ParagraphStyle('Hdr', parent=styles['Normal'], fontSize=8.5, leading=11, textColor=colors.white, fontName='Helvetica-Bold')
    def P(t): return Paragraph(t, cell)
    def H(t): return Paragraph(t, hdr)
    rows = [
        [H("Subject"), H("Topic"), H("Real source")],
        [P("History"), P("Shivaji Maharaj, Peshwa Period, Phule, Agarkar/Ranade, Ambedkar, Karve, Tilak/Freedom Movement, Formation of Maharashtra (1960)"), P("Class 8 History &amp; Civics (Balbharati) &mdash; confirmed by keyword match; exact chapter numbers not yet individually re-verified")],
        [P("Polity"), P("Vidhan Sabha/Vidhan Parishad, Panchayati Raj/Zilla Parishad, Urban Local Bodies, State Election Commission"), P("Class 10 History &amp; Political Science (Balbharati) &mdash; topic-level match only")],
        [P("Geography"), P("Physical Divisions (Konkan/Sahyadri/Desh/Vidarbha/Marathwada), Minerals &amp; Industries, Irrigation, Administrative Divisions"), P("Found via keyword match across the 3 Geography books &mdash; chapter-level detail not confirmed")],
    ]
    t = Table(rows, colWidths=[20*mm, 78*mm, 72*mm])
    t.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#1F3864')),
        ('TEXTCOLOR', (0,0), (-1,0), colors.white),
        ('FONTNAME', (0,0), (-1,0), 'Helvetica-Bold'),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#BFBFBF')),
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('FONTSIZE', (0,0), (-1,-1), 8.5),
        ('LEFTPADDING', (0,0), (-1,-1), 5), ('RIGHTPADDING', (0,0), (-1,-1), 5),
        ('TOPPADDING', (0,0), (-1,-1), 4), ('BOTTOMPADDING', (0,0), (-1,-1), 4),
    ]))
    story.append(t)
    story.append(Spacer(1, 12))

    story.append(Paragraph("NOT FOUND &mdash; DO NOT TREAT AS CONFIRMED (likely fabricated by an earlier pass)", h2))
    story.append(Paragraph(
        "&#9888; <b>&quot;River Systems of Maharashtra: Godavari, Krishna, Tapi, Narmada basins&quot;</b> &mdash; misleading. "
        "The real chapter (&quot;Physiography and Drainage&quot;, Class 10 Geography) covers India's national river "
        "systems; Maharashtra's rivers appear only as examples within that national picture, not as a dedicated "
        "Maharashtra chapter.", warn))
    story.append(Spacer(1, 4))
    story.append(Paragraph(
        "&#9888; <b>&quot;Climate and Rainfall Pattern of Maharashtra&quot;</b> &mdash; no matching chapter found in any of "
        "the 3 Geography books searched. The real &quot;Climate&quot; chapter (Class 10) is an India-vs-Brazil "
        "comparison, not Maharashtra-specific.", warn))
    story.append(Spacer(1, 4))
    story.append(Paragraph(
        "&#9888; <b>&quot;Soil Types of Maharashtra&quot;</b> &mdash; no dedicated Soils chapter exists in any of the 3 "
        "Geography books (confirmed: the phrase &quot;soil type&quot; appears only once across all three, in passing).",
        warn))
    story.append(Spacer(1, 4))
    story.append(Paragraph(
        "&#9888; <b>&quot;Agriculture and Major Crops of Maharashtra&quot;</b> &mdash; no matching dedicated chapter found.",
        warn))
    story.append(Spacer(1, 10))
    story.append(Paragraph(
        "<b>Recommendation:</b> treat the four flagged items above as unverified and skip reading them until a "
        "dedicated follow-up pass either finds their real source or removes them from the schedule tables "
        "entirely. The confirmed-real History/Polity/Geography topics above are safe to study, but match them to "
        "the actual downloaded book (see folder path above) rather than relying on the exact chapter numbers "
        "currently printed elsewhere in this document, which have not yet been individually re-verified.",
        normal))
    doc.build(story)

build("D:/MPSC/stbd_note_plan.pdf")
build("D:/MPSC/stbd_note_cal.pdf")
print("built both note PDFs")
