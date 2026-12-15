import { usePersistentState } from './store.js'

// Marathi UI toggle, scoped to the Rajyaseva track (per request: "under mpsc
// rajyaseva under two tabs one for english and another for marathi"). This
// translates the app's own interface text (menu, buttons, headings) -- the
// underlying chapter/book data and question banks are translated separately
// (much larger effort, tracked apart from this).
export function useLang() {
  return usePersistentState('mst_lang', 'en')
}

const DICT = {
  // Sidebar / nav
  'Dashboard': 'डॅशबोर्ड',
  'Daily Timetable': 'दैनंदिन वेळापत्रक',
  'Books & Chapters': 'पुस्तके आणि प्रकरणे',
  'Prelims Practice': 'पूर्व सराव',
  'Mains Exam': 'मुख्य परीक्षा',
  'Has This Been Asked Before?': 'हा प्रश्न आधी विचारला आहे का?',
  'Study Material (PDFs)': 'अभ्यास साहित्य (PDF)',
  'Revision': 'उजळणी',
  'Subject Revision Test': 'विषय उजळणी चाचणी',
  'Weak Topics': 'कच्चे विषय',
  'Notebook': 'नोंदवही',
  'Resources': 'संसाधने',
  'Other Exams': 'इतर परीक्षा',
  'Ask AI': 'एआयला विचारा',
  'Fasttrack Batch': 'फास्टट्रॅक बॅच',
  'Backup & Restore': 'बॅकअप आणि पुनर्संचयन',
  'Behavioral Prep': 'वर्तन तयारी',
  'Companies': 'कंपन्या',
  'Rajyaseva (2027/2028)': 'राज्यसेवा (२०२७/२०२८)',
  'B.Ed CET / Group C': 'बी.एड सीईटी / गट क',
  'IT Interview Prep': 'आयटी मुलाखत तयारी',
  'English': 'इंग्रजी',
  'Marathi': 'मराठी',
  // Common headings / buttons
  "Today's Agenda": 'आजचा अजेंडा',
  'Pacing Projection': 'प्रगती अंदाज',
  'Expected vs. Current Timeline': 'अपेक्षित वि. सद्य वेळापत्रक',
  'Chapters read overall': 'एकूण वाचलेली प्रकरणे',
  'Scheduled days completed': 'पूर्ण झालेले नियोजित दिवस',
  'Current day streak': 'सध्याची सलग दिवसांची मालिका',
  'Weak-topic notes logged': 'नोंदवलेले कच्च्या विषयांचे टिपण',
  'Open PDF': 'PDF उघडा',
  'Sync now': 'आता सिंक करा',
  'Mark all read': 'सर्व वाचले म्हणून चिन्हांकित करा',
}

export function t(lang, key) {
  if (lang !== 'mr') return key
  return DICT[key] || key
}
