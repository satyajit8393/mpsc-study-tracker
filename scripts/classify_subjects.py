# -*- coding: utf-8 -*-
import json, re, collections, sys

SRC = r"D:\MPSC\StudyTracker\src\data\practice-questions.json"

GS_KEYWORDS = {
    "History": [
        "king","dynasty","empire","mughal","maratha","peshwa","british rule","freedom movement",
        "independence","revolt","1857","gandhi","nehru","tilak","ranade","phule","ambedkar",
        "shivaji","treaty of","colonial","east india company","maurya","gupta","chola","vedic",
        "harappa","indus valley","buddhism","jainism","sultanate","viceroy","governor general",
        "quit india","non-cooperation","satyagraha","partition of india","sepoy","akbar","aurangzeb",
        "chhatrapati","freedom fighter","national movement","swadeshi","bhagat singh","subhas chandra",
        "lokmanya","savarkar","1942","1947","revolution of 1857","mahatma","historical","ancient india",
        "medieval","modern indian history",
    ],
    "Geography": [
        "river","mountain","plateau","climate","monsoon","rainfall","soil type","forest cover",
        "vegetation","latitude","longitude","ocean current","continent","earthquake","volcano",
        "mineral resource","natural resources","agriculture","crop","irrigation","dam","water resource",
        "basin","coastline","peninsula","district","population density","urbanization","migration",
        "drought","cyclone","geographical","physiography","topography","deccan","western ghats",
        "himalay","tributary","delta","monsoon season","wind","pressure belt","map reading",
        "census","scheduled tribe population","union territory","biggest countries","area) in ascending",
        "largest state","smallest state","in area",
    ],
    "Polity": [
        "constitution","parliament","lok sabha","rajya sabha","president of india","governor",
        "judiciary","supreme court","high court","fundamental right","directive principle",
        "constitutional amendment","panchayat","municipal corporation","election commission",
        "article ","schedule of the constitution","the bill","the act,","ordinance","council of ministers",
        "prime minister","chief minister","legislature","federalism","union list","state list",
        "concurrent list","writ","judicial review","emergency provision","speaker","vidhan sabha",
        "local self-government","gram sabha","zilla parishad","citizenship","preamble","fundamental duty",
        "committee of the","constituent assembly","privilege committee","prosecuted and punished",
        "double jeopardy","objective resolution","amendment bill","public interest litigation",
    ],
    "Economy": [
        "gdp","inflation","budget","fiscal deficit","monetary policy","reserve bank","rbi","taxation",
        "goods and services tax","gst","subsidy","poverty line","unemployment","five year plan",
        "niti aayog","disinvestment","foreign trade","export","import duty","stock market","sensex",
        "economic survey","national income","per capita income","industrial policy","msme",
        "cooperative society","rural development","employment scheme","mgnrega","banking sector",
        "economic growth","inflation rate","demonetisation","public sector",
    ],
    "Science": [
        "cell structure","atom","molecule","chemical reaction","physics","biology","kinetic energy",
        "electricity","vaccine","disease","nutrition","vitamin","technology","computer","internet",
        "satellite","isro","space mission","nuclear","radioactive","chemical element","compound",
        "photosynthesis","dna","gene","virus","bacteria","human body","respiratory system","digestive",
        "scientific","innovation","biotechnology","genome","sound","decibel","viscosity","isotope",
        "universe","wavelength","bernoulli","taxon","classification of animals","focal length",
        "narcotics","latex","plants extract","reproductive health","propagation of sound","expanding",
        "frequency","gases","temperature","mass ratio",
    ],
    "Current Affairs": [
        "recently launched","summit","international award","conference held","committee report",
        "global index","world ranking","g20","international agreement","mou signed","appointment of",
        "recently in news","which country","award for","2024","2025","2026","government scheme",
        "yojana","abhiyan",
    ],
    "Environment": [
        "biodiversity","wildlife sanctuary","national park","pollution","climate change","conservation",
        "endangered species","ecosystem","ramsar site","ecology","ozone layer","carbon emission",
        "renewable energy","sustainable development","kyoto protocol","montreal protocol","tiger reserve",
        "biosphere reserve","mangrove","afforestation","deforestation",
    ],
    "Art & Culture": [
        "classical dance","folk dance","festival","classical music","temple architecture","monument",
        "world heritage","unesco","painting style","sculpture","literature of","poet ","folk art",
        "architecture of","fort of","saint ","bhakti movement","sufi","warli","lavani","tamasha",
    ],
}

CSAT_KEYWORDS = {
    "Comprehension": [
        "passage","the author","central idea","fill in the blank","fill the space","the best among the given options",
        "choose the correct option","make two sentences","equivalent meaning","select the appropriate pair of words",
        "which of the following best","opposite of","synonym","antonym","paragraph",
    ],
    "Reasoning": [
        "syllogism","which one does not belong","find the odd","logical sequence","statement and conclusion",
        "arrangement","blood relation","coding and decoding","analogy","classification","direction sense",
        "venn diagram","series completion","select the correct conclusion","consider the following statements",
        "assertion (a)","reason (r)","scored more marks","scored less marks","fewer marks","more than",
        "stands for","in the following sequence","which code","if the following",
    ],
    "Quantitative Aptitude": [
        "percentage","ratio and proportion","profit and loss","average of","speed and distance",
        "time and work","simple interest","compound interest","lcm","hcf","equation","simplify",
        "calculate the value","present ages","number series","square root","area of","perimeter",
        "race","kilometer","meters","find the value","how many years","ratio of their ages",
    ],
    "Decision-Making": [
        "best course of action","you are the officer","as a district collector","what should you do",
        "most appropriate action","in this situation","as an administrator","your subordinate",
        "you are occupying","as a civil servant","as a government officer","met with an accident",
    ],
    "Data Interpretation": [
        "table given below","bar graph","pie chart","data given below","based on the data",
        "following table","graph given below","chart given below","study the table","study the graph",
    ],
}

def classify(text_en, text_mr, keywords, fallback):
    text = (text_en or "").lower()
    best_cat, best_score = fallback, 0
    for cat, kws in keywords.items():
        score = sum(1 for kw in kws if kw in text)
        if score > best_score:
            best_score = score
            best_cat = cat
    return best_cat

def main():
    with open(SRC, encoding="utf-8") as f:
        data = json.load(f)

    counts = collections.Counter()
    for q in data:
        if q["paper"] == "GS":
            subj = classify(q.get("questionText"), q.get("questionTextMr"), GS_KEYWORDS, "General/Miscellaneous")
        else:
            subj = classify(q.get("questionText"), q.get("questionTextMr"), CSAT_KEYWORDS, "General Mental Ability")
        q["subject"] = subj
        counts[(q["paper"], subj)] += 1

    with open(SRC, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)

    for (paper, subj), c in sorted(counts.items()):
        print(paper, subj, c)

if __name__ == "__main__":
    main()
