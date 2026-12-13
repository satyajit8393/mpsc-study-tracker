import json, re, hashlib
from datetime import datetime
import pdfplumber

def stable_id(date_iso, subject):
    # date+subject is stable across re-extractions even if minor task-text
    # reconstruction details shift; date+subject pairs don't repeat in this schedule.
    key = f"{date_iso}|{subject}".lower()
    return "d_" + hashlib.sha1(key.encode("utf-8")).hexdigest()[:12]

CAL = "../../MPSC_Daily_Reading_Calendar.pdf"

def parse_date(s):
    return datetime.strptime(s.strip(), "%d %b %Y")

def to_iso(dt):
    return dt.strftime("%Y-%m-%d")

def clean(s):
    if s is None:
        return ""
    return re.sub(r"\s+", " ", s.replace("\n", " ")).strip()

# ---- Pass 1: build phase/week period index from plain text, in page order ----
periods = []  # list of {week_label, start, end, phase}
current_phase = None

with pdfplumber.open(CAL) as pdf:
    for page in pdf.pages:
        text = page.extract_text() or ""
        for line in text.split("\n"):
            line = line.strip()
            m_phase = re.match(r"^(PHASE [A-Z](?: EXTENSION)? - .+|2028 BACKUP CYCLE.*)$", line)
            if m_phase:
                current_phase = m_phase.group(1)
                continue
            m_week = re.match(r"^Week\s+([A-Za-z0-9]+):\s+(\d{2} \w{3} \d{4})\s*-\s*(\d{2} \w{3} \d{4})$", line)
            if m_week:
                label, start_s, end_s = m_week.groups()
                periods.append({
                    "week_label": f"Week {label}",
                    "start": parse_date(start_s),
                    "end": parse_date(end_s),
                    "phase": current_phase or "PHASE A",
                })

print("periods found:", len(periods))

def find_period(dt):
    for p in periods:
        if p["start"] <= dt <= p["end"]:
            return p
    return None

# ---- Pass 2: extract every day-row via tables, assign phase/week by date ----
rows = []
rid = 0

with pdfplumber.open(CAL) as pdf:
    for page in pdf.pages:
        tables = page.extract_tables()
        for table in tables:
            if not table or not table[0]:
                continue
            header = [clean(h) for h in table[0]]
            if header[:2] != ["Day", "Date"]:
                continue
            for row in table[1:]:
                if not row or len(row) < 3:
                    continue
                day = clean(row[0])
                date_s = clean(row[1])
                subject = clean(row[2])
                if not day or not date_s:
                    continue
                # The main task cell sometimes has an embedded newline where a stray
                # overflow fragment from a later column belongs *inserted mid-string*,
                # not appended at the end (pdfplumber mis-splits one wrapped line into
                # an extra column). Interleave: line0 + stray0 + line1 + stray1 + ...
                main_cell = row[3] or ""
                lines = main_cell.split("\n")
                strays = [c for c in row[4:] if c]
                combined_stray = "".join(strays)  # all stray fragments belong at the same wrap gap
                if len(lines) >= 2:
                    task = lines[0] + combined_stray + " " + " ".join(lines[1:])
                else:
                    task = lines[0] + ((" " + combined_stray) if combined_stray else "")
                task = re.sub(r"\s+", " ", task).strip()
                try:
                    dt = parse_date(date_s)
                except ValueError:
                    continue
                period = find_period(dt)
                week_label = period["week_label"] if period else "Unknown Week"
                phase = period["phase"] if period else "Unknown Phase"
                rid += 1
                rows.append({
                    "id": stable_id(to_iso(dt), subject),
                    "date": to_iso(dt),
                    "day": day,
                    "week": week_label,
                    "phase": phase,
                    "subject": subject,
                    "task": task,
                    "isRevision": subject.lower().startswith("evening"),
                    "isMock": subject.lower() == "mock",
                })

print("total day-rows extracted:", len(rows))

# split into 2027 plan (everything before "2028 BACKUP CYCLE") vs 2028 plan
rows_2027 = [r for r in rows if not r["phase"].upper().startswith("2028 BACKUP")]
rows_2028 = [r for r in rows if r["phase"].upper().startswith("2028 BACKUP")]

print("2027 plan rows:", len(rows_2027))
print("2028 plan rows:", len(rows_2028))

from collections import Counter
print("phases in 2027:", Counter(r["phase"] for r in rows_2027))

with open("../src/data/schedule-2027.json", "w", encoding="utf-8") as f:
    json.dump(rows_2027, f, ensure_ascii=False, indent=2)
with open("../src/data/schedule-2028.json", "w", encoding="utf-8") as f:
    json.dump(rows_2028, f, ensure_ascii=False, indent=2)
