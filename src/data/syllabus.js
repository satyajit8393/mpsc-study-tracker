// MPSC Rajyaseva (State Services) combined exam syllabus -- standard public
// syllabus structure (Prelims GS + CSAT, Mains papers I-VI + optional +
// interview), in English and Marathi. This is the published exam structure,
// not copyrighted creative text.
export const SYLLABUS_EN = {
  prelims: {
    title: 'Preliminary Examination',
    papers: [
      {
        name: 'Paper I — General Studies',
        marks: 200,
        topics: [
          'Current events of state, national and international significance',
          'History of India (with special reference to Maharashtra) and Indian National Movement',
          'Maharashtra, India and World Geography — physical, social, economic',
          'Maharashtra and Indian Polity, Panchayati Raj, Public Administration',
          'Economic and Social Development — Sustainable Development, Poverty, Inclusion, Demographics, Social Sector initiatives',
          'Environmental ecology, Biodiversity and Climate Change — general issues',
          'General Science',
        ],
      },
      {
        name: 'Paper II — CSAT',
        marks: 200,
        topics: [
          'Comprehension',
          'Interpersonal skills including communication',
          'Logical reasoning and analytical ability',
          'Decision-making and problem-solving',
          'General mental ability',
          'Basic numeracy (Class X level) — numbers, data interpretation',
        ],
        note: 'Qualifying paper (33% minimum); does not count toward the merit list.',
      },
    ],
  },
  mains: {
    title: 'Main Examination',
    papers: [
      { name: 'Paper I — Marathi', marks: 100 },
      { name: 'Paper II — English', marks: 100 },
      { name: 'Paper III — General Studies 1 (History, Geography)', marks: 150 },
      { name: 'Paper IV — General Studies 2 (Indian Constitution, Polity, Law, Public Administration)', marks: 150 },
      { name: 'Paper V — General Studies 3 (Human Resource Development, Human Rights)', marks: 150 },
      { name: 'Paper VI — General Studies 4 (Economics and Planning, Science and Technology)', marks: 150 },
    ],
  },
  interview: {
    title: 'Interview',
    marks: 50,
    note: 'Personality test conducted after Mains for posts where prescribed.',
  },
}

export const SYLLABUS_MR = {
  prelims: {
    title: 'पूर्व परीक्षा',
    papers: [
      {
        name: 'पेपर १ — सामान्य अध्ययन',
        marks: 200,
        topics: [
          'राज्य, राष्ट्रीय व आंतरराष्ट्रीय महत्त्वाच्या चालू घडामोडी',
          'भारताचा इतिहास (विशेषतः महाराष्ट्राच्या संदर्भात) व भारतीय राष्ट्रीय चळवळ',
          'महाराष्ट्र, भारत व जगाचा भूगोल — प्राकृतिक, सामाजिक, आर्थिक',
          'महाराष्ट्र व भारतीय राज्यव्यवस्था, पंचायत राज, लोकप्रशासन',
          'आर्थिक व सामाजिक विकास — शाश्वत विकास, गरिबी, समावेशन, लोकसंख्याशास्त्र, सामाजिक क्षेत्रातील उपक्रम',
          'पर्यावरणीय पारिस्थितिकी, जैवविविधता व हवामान बदल — सर्वसाधारण मुद्दे',
          'सामान्य विज्ञान',
        ],
      },
      {
        name: 'पेपर २ — सीसॅट (CSAT)',
        marks: 200,
        topics: [
          'आकलन',
          'संभाषण कौशल्यांसह आंतरवैयक्तिक कौशल्ये',
          'तार्किक युक्तिवाद व विश्लेषणात्मक क्षमता',
          'निर्णयक्षमता व समस्या सोडवणे',
          'सामान्य मानसिक क्षमता',
          'मूलभूत अंकगणित (दहावीचा स्तर) — संख्या, आकडेवारीचे विश्लेषण',
        ],
        note: 'पात्रता पेपर (किमान ३३%); गुणवत्ता यादीत गणला जात नाही.',
      },
    ],
  },
  mains: {
    title: 'मुख्य परीक्षा',
    papers: [
      { name: 'पेपर १ — मराठी', marks: 100 },
      { name: 'पेपर २ — इंग्रजी', marks: 100 },
      { name: 'पेपर ३ — सामान्य अध्ययन १ (इतिहास, भूगोल)', marks: 150 },
      { name: 'पेपर ४ — सामान्य अध्ययन २ (भारतीय राज्यघटना, राज्यव्यवस्था, कायदा, लोकप्रशासन)', marks: 150 },
      { name: 'पेपर ५ — सामान्य अध्ययन ३ (मानव संसाधन विकास, मानवी हक्क)', marks: 150 },
      { name: 'पेपर ६ — सामान्य अध्ययन ४ (अर्थशास्त्र व नियोजन, विज्ञान व तंत्रज्ञान)', marks: 150 },
    ],
  },
  interview: {
    title: 'मुलाखत',
    marks: 50,
    note: 'ज्या पदांसाठी विहित आहे तेथे मुख्य परीक्षेनंतर व्यक्तिमत्त्व चाचणी घेतली जाते.',
  },
}
