// Maps the short book/class codes used in chapters.json (e.g. "Cl.6", "MH",
// "Cl.11-WH") to the actual textbook title, so day rows and class-section
// headings can show "NCERT Class 6 - Our Pasts I" instead of just "Cl.6".
// Keyed by "<subject>::<book code>" since the same code (e.g. "Cl.9") means a
// different book per subject; falls back to the subject-only default in
// BOOK_NAMES_BY_CODE, then to the raw code itself if nothing matches.
const BY_SUBJECT_AND_CODE = {
  History: {
    'Cl.6': 'NCERT Class 6 - Our Pasts I',
    'Cl.7': 'NCERT Class 7 - Our Pasts II',
    'Cl.8': 'NCERT Class 8 - Our Pasts III',
    MH: 'Maharashtra State Board - History & Civics',
    'Cl.10-ICW 2': 'NCERT Class 10 - India and the Contemporary World II',
    'Cl.11-WH': 'NCERT Class 11 - Themes in World History',
    'Cl.12-TIH 1': 'NCERT Class 12 - Themes in Indian History I',
    'Cl.12-TIH 2': 'NCERT Class 12 - Themes in Indian History II',
    'Cl.12-TIH 3': 'NCERT Class 12 - Themes in Indian History III',
  },
  Geography: {
    'Cl.6': 'NCERT Class 6 - The Earth Our Habitat',
    'Cl.7': 'NCERT Class 7 - Our Environment',
    'Cl.8': 'NCERT Class 8 - Resource and Development',
    'Cl.9': 'NCERT Class 9 - Contemporary India I',
    'Cl.10': 'NCERT Class 10 - Contemporary India II',
    MH: 'Maharashtra State Board - Geography',
    'Cl.11-FP G': 'NCERT Class 11 - Fundamentals of Physical Geography',
    'Cl.11-IPE': 'NCERT Class 11 - India: Physical Environment',
    'Cl.12-FH G': 'NCERT Class 12 - Fundamentals of Human Geography',
    'Cl.12-IPE co': 'NCERT Class 12 - India: People and Economy',
  },
  Polity: {
    'Cl.6': 'NCERT Class 6 - Social and Political Life I',
    'Cl.7': 'NCERT Class 7 - Social and Political Life II',
    'Cl.8': 'NCERT Class 8 - Social and Political Life III',
    'Cl.9': 'NCERT Class 9 - Democratic Politics I',
    'Cl.10': 'NCERT Class 10 - Democratic Politics II',
    MH: 'Maharashtra State Board - Polity',
    'Cl.11-PT': 'NCERT Class 11 - Political Theory',
    'Cl.11-ICW': 'NCERT Class 11 - Indian Constitution at Work',
    'Cl.12-CW P': 'NCERT Class 12 - Contemporary World Politics',
    'Cl.12-PII': 'NCERT Class 12 - Politics in India Since Independence',
  },
  Science: {
    'Cl.6': 'NCERT Class 6 - Science',
    'Cl.7': 'NCERT Class 7 - Science',
    'Cl.8': 'NCERT Class 8 - Science',
    'Cl.9': 'NCERT Class 9 - Science',
    'Cl.10': 'NCERT Class 10 - Science',
  },
  Economics: {
    'Cl.9': 'NCERT Class 9 - Economics',
    'Cl.10': 'NCERT Class 10 - Understanding Economic Development',
    'Cl.11-12': 'NCERT Class 11/12 - Economics',
    'Cl.11-IED': 'NCERT Class 11 - Indian Economic Development',
    'Cl.12-Mac ro': 'NCERT Class 12 - Introductory Macroeconomics',
  },
  'Maths/CSAT': {
    CSAT: 'CSAT - Aptitude Practice',
    'Cl.6': 'NCERT Class 6 - Mathematics',
    'Cl.7': 'NCERT Class 7 - Mathematics',
    'Cl.8': 'NCERT Class 8 - Mathematics',
  },
  'Maharashtra Economy': {
    'St.Bd': 'Maharashtra State Board - Economy',
  },
}

// Some subject names contain a literal "/" (e.g. "Maths/CSAT", "Cloud Basics
// (AWS / Azure)") which can't be used as-is as a single folder name --
// replaced with "-" everywhere a subject becomes a public/books-pdf/ path,
// consistently in both the generator scripts and the app's own lookup.
export function pdfFolderName(subject) {
  return (subject || '').replace(/\//g, '-').trim()
}

export function bookDisplayName(subject, book) {
  return BY_SUBJECT_AND_CODE[subject]?.[book] || book
}

// No real cover photos are available for these books, so each gets a small
// generic colored icon badge (subject-colored, book-code initials) instead
// -- consistent per subject, and distinct enough per class/book to recognize
// at a glance. Colors mirror the Sidebar's TOOL_ICONS palette style.
const SUBJECT_COLORS = {
  History: '#E07A5F',
  Geography: '#2A9D8F',
  Polity: '#3D8BFD',
  Science: '#43AA8B',
  Economics: '#E9A62A',
  'Maths/CSAT': '#7C4DFF',
  'Maharashtra History & Civics': '#E07A5F',
  'Maharashtra Geography': '#2A9D8F',
  'Maharashtra Polity / Local Self-Government': '#3D8BFD',
  'Maharashtra Economy': '#E9A62A',
}

export function bookIconColor(subject) {
  return SUBJECT_COLORS[subject] || '#8D6E63'
}

export function bookIconLetters(book) {
  const classMatch = /Cl\.(\d+)/.exec(book || '')
  if (classMatch) return classMatch[1]
  const cleaned = (book || '').replace(/[^A-Za-z0-9]/g, '')
  return (cleaned.slice(0, 2) || '?').toUpperCase()
}

// For grouping the PDF library "class-wise, then subject-wise" -- anything
// without a plain "Cl.<n>" code (MH, CSAT, St.Bd, reference-book subjects)
// goes in one shared bucket at the end rather than being guessed at.
export function bookClassGroup(book) {
  const m = /Cl\.(\d+)/.exec(book || '')
  return m ? `Class ${m[1]}` : 'State Board / Reference'
}

export function bookClassOrder(group) {
  const m = /^Class (\d+)$/.exec(group)
  return m ? Number(m[1]) : 99
}
