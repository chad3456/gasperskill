/* EMPEROR: every word and number printed on a card.
   camp: "S" = saffron (the Bhakts), "R" = red (the Sickulars). Both are the insults each side uses for the other.
   res:  c coin, m muscle, n noise, f faith
   w:    how many steps the answer drags the Republic if it becomes law */
const CARDS = {};

CARDS.res = {
  c: { name: "Coin", hint: "money, white or black" },
  m: { name: "Muscle", hint: "police, goons, bodies" },
  n: { name: "Noise", hint: "headlines, trolls, prime time" },
  f: { name: "Faith", hint: "trust, blind or earned" }
};

CARDS.camps = {
  S: { name: "Bhakts", one: "Bhakt", creed: "Order first. The nation is a temple and someone must guard the door." },
  R: { name: "Sickulars", one: "Sickular", creed: "Rights first. The nation is a promise and someone must read the fine print." }
};

/* Eight suits, eight provinces, one throne */
CARDS.zones = [
  { id: 0, name: "Treasury", suit: "Finance" },
  { id: 1, name: "Street", suit: "Human rights" },
  { id: 2, name: "Court", suit: "Constitution" },
  { id: 3, name: "Granary", suit: "Food" },
  { id: 4, name: "Barracks", suit: "National security" },
  { id: 5, name: "Shrine", suit: "Religion" },
  { id: 6, name: "Village", suit: "Caste and quota" },
  { id: 7, name: "Secretariat", suit: "Protocol" },
  { id: 8, name: "Throne", suit: "Power" }
];

/* What happens to the table when an answer wins */
CARDS.fx = {
  tax: "The richest player loses 2 resources.",
  relief: "The poorest player gains 1 Coin, 1 Noise and 1 Faith.",
  purge: "Every player loses 1 loose supporter in this province.",
  boom: "Everyone who voted for it gains 1 Coin.",
  hush: "Every player loses 1 Noise.",
  rally: "Whoever leads this province gains a supporter there.",
  curfew: "This province is sealed until the next debate.",
  flame: "One more open seat here catches fire.",
  liar: "The player with the worst karma loses 2 resources.",
  saint: "The player with the best karma gains 2 Faith.",
  draft: "Every player gains 1 Muscle."
};

CARDS.policies = [
  /* Finance */
  { z: 0, t: "The nameless donor", q: "Should companies be allowed to fund parties in secret again?",
    yes: { camp: "S", w: 1, say: "Name the donors and the next government will hunt them.", pay: { c: 3 }, fx: "boom" },
    no: { camp: "R", w: 1, say: "If you are ashamed of the cheque, do not sign it.", pay: { f: 2, c: 1 }, fx: "tax" },
    fact: "₹16,518 crore of electoral bonds were sold in 30 rounds before the Supreme Court struck the scheme down as unconstitutional on 15 February 2024.",
    src: "Finance Ministry reply to the Lok Sabha, February 2024" },
  { z: 0, t: "The top shelf", q: "Should the super-rich pay a 2% tax on their wealth every year?",
    yes: { camp: "R", w: 2, say: "They did not build it alone. Send the bill.", pay: { f: 2, n: 1 }, fx: "tax" },
    no: { camp: "S", w: 1, say: "Tax the golden goose and it lays its eggs in Dubai.", pay: { c: 2, n: 1 }, fx: "boom" },
    fact: "The top 1% held 40.1% of India's wealth and took 22.6% of its income in 2022-23.",
    src: "World Inequality Lab, March 2024" },
  { z: 0, t: "The third who pay", q: "Should income tax be scrapped and replaced by a heavier tax on everything you buy?",
    yes: { camp: "S", w: 1, say: "Stop punishing the few honest salaries.", pay: { c: 2, n: 1 }, fx: "boom" },
    no: { camp: "R", w: 1, say: "Then a rickshaw puller pays the same rate as his landlord.", pay: { f: 2, c: 1 }, fx: "relief" },
    fact: "Of 8.40 crore returns filed for 2024-25 up to December 2024, 5.58 crore showed zero tax owed. That is about two in three.",
    src: "Government reply to the Lok Sabha" },

  /* Human rights */
  { z: 1, t: "Guilty until free", q: "Should anti-terror law be amended so that bail is the rule?",
    yes: { camp: "R", w: 2, say: "The trial should not be the sentence.", pay: { f: 1, m: 1, n: 1 }, fx: "saint" },
    no: { camp: "S", w: 1, say: "One wrong bail and you will count the bodies.", pay: { m: 2, f: 1 }, fx: "draft" },
    fact: "10,440 people were arrested under the UAPA between 2019 and 2023. In the same years 335 were convicted.",
    src: "Home Ministry data in the Lok Sabha, December 2025" },
  { z: 1, t: "The kill switch", q: "May the state switch off the internet to stop a riot?",
    yes: { camp: "S", w: 1, say: "A rumour travels faster than an ambulance.", pay: { m: 2, n: 1 }, fx: "hush" },
    no: { camp: "R", w: 1, say: "Darkness is where the beating happens.", pay: { n: 3 }, fx: "flame" },
    fact: "India recorded 65 internet shutdowns in 2025, second in the world. The year before it was 84.",
    src: "Access Now, 2025 and 2026 reports" },
  { z: 1, t: "Two grooms", q: "Should same-sex marriage be written into law?",
    yes: { camp: "R", w: 1, say: "The state has no seat at the mandap.", pay: { n: 2, f: 1 }, fx: "relief" },
    no: { camp: "S", w: 1, say: "Marriage is older than your Constitution.", pay: { f: 3 }, fx: "rally" },
    fact: "The Supreme Court declined to recognise it in October 2023 and left it to Parliament. Review petitions were dismissed in January 2025.",
    src: "Supriyo v. Union of India" },

  /* Constitution */
  { z: 2, t: "One day, one vote", q: "Should every election in India be held at the same time?",
    yes: { camp: "S", w: 2, say: "Govern for five years. Campaign for one month.", pay: { c: 1, m: 1, n: 1 }, fx: "curfew" },
    no: { camp: "R", w: 1, say: "Fear of the next election is the only leash we have.", pay: { n: 2, f: 1 }, fx: "flame" },
    fact: "The 129th Amendment Bill was introduced in December 2024 by 269 votes to 198. It was still with a joint committee in November 2026.",
    src: "Lok Sabha division; press reports, November 2026" },
  { z: 2, t: "The waiting room", q: "Should every undertrial who has served half the maximum sentence walk free?",
    yes: { camp: "R", w: 1, say: "We jail the poor and call it paperwork.", pay: { f: 2, m: 1 }, fx: "relief" },
    no: { camp: "S", w: 1, say: "Tell that to the family of the victim.", pay: { m: 2, n: 1 }, fx: "draft" },
    fact: "72.6% of the people in Indian prisons in 2024 had not been convicted. That is about 3.71 lakh people.",
    src: "NCRB, Prison Statistics India 2024, via press" },
  { z: 2, t: "The accused legislator", q: "Should anyone charged with a serious crime be barred from contesting?",
    yes: { camp: "R", w: 1, say: "You cannot get a peon's job with that file.", pay: { f: 1, c: 1, n: 1 }, fx: "liar" },
    no: { camp: "S", w: 1, say: "Then a police station decides every election.", pay: { m: 2, c: 1 }, fx: "rally" },
    fact: "251 of the 543 winners in the 2024 general election, or 46%, declared criminal cases against themselves.",
    src: "Association for Democratic Reforms, June 2024" },

  /* Food */
  { z: 3, t: "The free sack", q: "Should free grain end and cash go to bank accounts instead?",
    yes: { camp: "S", w: 1, say: "Trust the poor with money, not queues.", pay: { c: 2, f: 1 }, fx: "boom" },
    no: { camp: "R", w: 1, say: "Nobody can eat a bank balance. Ask his wife.", pay: { f: 2, m: 1 }, fx: "relief" },
    fact: "Free grain was extended to about 81.35 crore people for five years from January 2024, at an estimated ₹11.80 lakh crore.",
    src: "Cabinet decision, PIB, 29 November 2023" },
  { z: 3, t: "The promised price", q: "Should farmers get a legal right to the minimum support price?",
    yes: { camp: "R", w: 1, say: "You gave industry a rescue and farmers a rope.", pay: { m: 2, f: 1 }, fx: "relief" },
    no: { camp: "S", w: 1, say: "Promise to buy everything and you will bankrupt everyone.", pay: { c: 2, n: 1 }, fx: "tax" },
    fact: "Farming employed 46.1% of workers in 2023-24 and produced about 17.7% of the economy's output that year.",
    src: "PLFS 2023-24; Economic Survey 2023-24" },
  { z: 3, t: "The egg", q: "Should every school lunch in the country include an egg?",
    yes: { camp: "R", w: 1, say: "Protein has no caste. Hunger does.", pay: { f: 1, m: 1, n: 1 }, fx: "relief" },
    no: { camp: "S", w: 1, say: "You will not teach my child to break a fast.", pay: { f: 3 }, fx: "rally" },
    fact: "14 states and territories served eggs in the school meal scheme as of 2023. The scheme fixes calories and protein, not the menu.",
    src: "Education Ministry, reported 2023" },

  /* National security */
  { z: 4, t: "The war chest", q: "Should defence take one rupee in every five the Union spends?",
    yes: { camp: "S", w: 1, say: "Peace is what you can afford to defend.", pay: { m: 2, f: 1 }, fx: "draft" },
    no: { camp: "R", w: 1, say: "You cannot shell a hungry child into patriotism.", pay: { f: 2, c: 1 }, fx: "relief" },
    fact: "The Defence Ministry was given ₹7.85 lakh crore for 2026-27, about 14.7% of the Union Budget and the most of any ministry.",
    src: "Union Budget 2026-27" },
  { z: 4, t: "Special powers", q: "Should the Armed Forces (Special Powers) Act be repealed?",
    yes: { camp: "R", w: 2, say: "A law that cannot be questioned is not a law.", pay: { f: 2, n: 1 }, fx: "flame" },
    no: { camp: "S", w: 2, say: "You try walking that road with a rulebook.", pay: { m: 3 }, fx: "curfew" },
    fact: "In late 2026 it still covered parts of Manipur, Nagaland, Arunachal Pradesh and Assam.",
    src: "Home Ministry notifications, September 2026" },
  { z: 4, t: "Four-year soldiers", q: "Should short-service recruitment to the forces be made permanent policy?",
    yes: { camp: "S", w: 1, say: "A younger army. A disciplined street.", pay: { m: 2, f: 1 }, fx: "draft" },
    no: { camp: "R", w: 1, say: "You train them to kill, then hand them a CV.", pay: { n: 2, m: 1 }, fx: "flame" },
    fact: "The Agnipath scheme as approved in 2022 keeps 25% of each batch after four years. The forces asked in 2026 to keep more.",
    src: "Defence Ministry scheme; press reports, July 2026" },

  /* Religion */
  { z: 5, t: "One code", q: "Should one civil code replace every religion's marriage and inheritance law?",
    yes: { camp: "S", w: 2, say: "One nation. One wife. One law.", pay: { f: 1, m: 2 }, fx: "rally" },
    no: { camp: "R", w: 1, say: "Uniform, tailored to whose measurements?", pay: { f: 2, n: 1 }, fx: "flame" },
    fact: "Uttarakhand became the first state since independence to enforce one, in January 2025. Gujarat's assembly passed its own in March 2026.",
    src: "Press reports, 2025 and 2026" },
  { z: 5, t: "God's landlord", q: "Should governments hand Hindu temples back to devotees?",
    yes: { camp: "S", w: 1, say: "You do not audit the mosque.", pay: { f: 3 }, fx: "saint" },
    no: { camp: "R", w: 1, say: "The last time priests ran it, half the village stood outside.", pay: { c: 2, n: 1 }, fx: "tax" },
    fact: "One Tamil Nadu department alone listed 36,627 temples under its charge.",
    src: "HR&CE policy note, 2021-22" },
  { z: 5, t: "Permission to convert", q: "Should changing your religion need the district magistrate's approval everywhere?",
    yes: { camp: "S", w: 1, say: "Faith is free. Rice bags are not.", pay: { f: 2, m: 1 }, fx: "curfew" },
    no: { camp: "R", w: 2, say: "God does not accept applications in triplicate.", pay: { f: 1, n: 2 }, fx: "saint" },
    fact: "The anti-conversion laws of 12 states were under challenge in the Supreme Court in February 2026.",
    src: "LiveLaw, February 2026" },

  /* Caste and quota */
  { z: 6, t: "The fifty wall", q: "Should the 50% ceiling on reservations be torn down?",
    yes: { camp: "R", w: 2, say: "Merit is what privilege calls itself in an interview.", pay: { n: 2, m: 1 }, fx: "rally" },
    no: { camp: "S", w: 1, say: "Then say it plainly: my child need not apply.", pay: { c: 2, f: 1 }, fx: "purge" },
    fact: "The ceiling dates from the Indra Sawhney judgment of 1992. Bihar's 65% quota was struck down by the Patna High Court in June 2024.",
    src: "Supreme Court; Patna High Court" },
  { z: 6, t: "Count everyone", q: "Should every quota be redrawn to match the new caste count?",
    yes: { camp: "R", w: 1, say: "You feared the number because you knew the number.", pay: { n: 2, f: 1 }, fx: "relief" },
    no: { camp: "S", w: 1, say: "Count castes and you will have castes forever.", pay: { m: 1, f: 2 }, fx: "purge" },
    fact: "Census 2027 is to record caste for the whole population, the first full count since 1931. Enumeration is set for February 2027.",
    src: "PIB, April 2026" },
  { z: 6, t: "The manhole", q: "Should the official in charge go to jail when a worker dies in a sewer?",
    yes: { camp: "R", w: 1, say: "We reached the Moon. He is still going down on a rope.", pay: { f: 1, m: 2 }, fx: "liar" },
    no: { camp: "S", w: 1, say: "Jail the clerk and the contractor buys a new one.", pay: { c: 2, m: 1 }, fx: "hush" },
    fact: "498 workers died cleaning sewers and septic tanks between January 2019 and June 2026.",
    src: "NCSK data in Parliament, August 2026" },

  /* Protocol */
  { z: 7, t: "One tongue", q: "Should Hindi be the only official language of the Union?",
    yes: { camp: "S", w: 2, say: "A nation that needs a translator is a conference.", pay: { m: 1, n: 2 }, fx: "rally" },
    no: { camp: "R", w: 1, say: "Say that again in Madurai. Slowly.", pay: { m: 2, n: 1 }, fx: "flame" },
    fact: "43.63% of Indians named Hindi as their mother tongue in 2011. The Constitution lists 22 languages.",
    src: "Census of India 2011" },
  { z: 7, t: "The closed ledger", q: "Should political parties have to answer Right to Information requests?",
    yes: { camp: "R", w: 1, say: "They ask you for Aadhaar. Ask them for a receipt.", pay: { c: 2, f: 1 }, fx: "liar" },
    no: { camp: "S", w: 1, say: "Open our books and the enemy writes our strategy.", pay: { c: 2, m: 1 }, fx: "hush" },
    fact: "In June 2013 the information commission ruled that six national parties were covered by the Act. None of them complied.",
    src: "Central Information Commission, 2013" },
  { z: 7, t: "The approved truth", q: "Should a government unit decide what counts as fake news?",
    yes: { camp: "S", w: 2, say: "Somebody must hold the pen.", pay: { n: 3 }, fx: "hush" },
    no: { camp: "R", w: 1, say: "The accused should not write the judgment.", pay: { f: 2, n: 1 }, fx: "saint" },
    fact: "India ranked 157th of 180 countries for press freedom in 2026, down from 151st a year earlier.",
    src: "Reporters Without Borders, April 2026" }
];

/* Each player holds all eight. Each is worn once, then burned. */
CARDS.masks = [
  { id: "bhakt", camp: "S", name: "The Andh Bhakt", tag: "Sees nothing. Shares everything.", fx: "Your vote counts for one more." },
  { id: "uncle", camp: "S", name: "WhatsApp Uncle", tag: "Forwarded as received.", fx: "Gain 1 Noise for every other player who voted like you." },
  { id: "bahubali", camp: "S", name: "The Bahubali", tag: "Eleven cases. Zero witnesses.", fx: "Throw out one loose rival supporter from the debated province." },
  { id: "baba", camp: "S", name: "The Godman", tag: "Renounced everything but the airstrip.", fx: "If your side wins, place a free supporter in the debated province." },
  { id: "idealist", camp: "R", name: "The Idealist", tag: "Right about everything. Elected to nothing.", fx: "If your side loses, gain 3 Faith." },
  { id: "naxal", camp: "R", name: "Dimagi Naxal", tag: "The revolution is in chapter four.", fx: "Argues the other side out of one vote. One open seat in the debated province catches fire." },
  { id: "comrade", camp: "R", name: "The Cursed Communist", tag: "Split into three factions over lunch.", fx: "Take 2 resources from the richest rival." },
  { id: "liberal", camp: "R", name: "The Drawing-Room Liberal", tag: "Has signed the petition. From the balcony.", fx: "Draw a conspiracy card." }
];

/* Playing any conspiracy costs 1 karma. */
CARDS.plots = [
  { id: "fake", n: 3, name: "Fake News", tag: "It was true when we printed it.", fx: "Drag the Republic 1 step in either direction.", need: "dir" },
  { id: "horse", n: 3, name: "Horse Trading", tag: "Forty MLAs, one resort, no signal.", fx: "Turn one loose rival supporter into yours.", need: "rival" },
  { id: "bulldozer", n: 2, name: "Bulldozer", tag: "The notice was pasted on the rubble.", fx: "Remove up to 2 loose supporters of one rival from one province.", need: "rival" },
  { id: "freebie", n: 3, name: "Mixer-Grinder Manifesto", tag: "A free mixer. No free electricity.", fx: "Gain 2 supporters to place in one province.", need: null },
  { id: "donor", n: 3, name: "Anonymous Donor", tag: "We would rather not say. So would he.", fx: "Gain 3 Coin and 2 Noise.", need: null },
  { id: "sting", n: 2, name: "Sting Operation", tag: "The pen was a camera. The camera was a pen.", fx: "Learn a rival's true camp. They lose 1 karma.", need: "player" },
  { id: "stay", n: 2, name: "Stay Order", tag: "Next hearing: after your term ends.", fx: "Nobody can touch your supporters until your next turn.", need: null },
  { id: "booth", n: 2, name: "Booth Capture", tag: "Turnout: 114%.", fx: "Place one supporter straight onto the Throne.", need: null },
  { id: "ordinance", n: 2, name: "Midnight Ordinance", tag: "Passed at 11:58. Read at 11:59.", fx: "Pull the Republic 2 steps back towards the centre.", need: null },
  { id: "toolkit", n: 2, name: "Toolkit", tag: "One Google Doc to end them all.", fx: "Every rival loses 1 of whatever they have most of.", need: null }
];

/* Printed when a supporter is placed on fire. */
CARDS.headlines = [
  { id: "raid", good: 0, t: "Taxmen find cash in washing machine", fx: "Lose half your Coin." },
  { id: "onion", good: 0, t: "Onions cross ₹100, tempers cross more", fx: "Lose 2 Faith." },
  { id: "tape", good: 0, t: "Old video resurfaces, minister does not", fx: "Lose 1 karma." },
  { id: "blackout", good: 0, t: "Network down in twelve districts", fx: "Every player loses all Noise." },
  { id: "seal", good: 0, t: "Curfew by evening, committee by morning", fx: "This province is sealed until the next debate." },
  { id: "leak", good: 0, t: "Diary leaked: it was you all along", fx: "Your true camp is shown to everyone." },
  { id: "washout", good: 0, t: "Rally washed out, chairs still billed", fx: "Lose 2 of whatever you have most of." },
  { id: "viral", good: 1, t: "Candidate dances, nation forgives", fx: "Gain 3 Noise." },
  { id: "monsoon", good: 1, t: "Monsoon on time, government takes credit", fx: "Gain 2 Faith and 1 Coin." },
  { id: "cup", good: 1, t: "India win the final, all scams postponed", fx: "Gain 1 of every resource." },
  { id: "clean", good: 1, t: "Clean chit arrives before the charge sheet", fx: "Gain 1 karma and 2 Coin." },
  { id: "wave", good: 1, t: "Pollsters detect a wave, then a beach", fx: "Gain 1 supporter here." },
  { id: "defect", good: 1, t: "Conscience awakens, joins ruling party", fx: "Gain a conspiracy card." }
];

/* Supporters for hire */
CARDS.crowds = [
  { name: "Paid by the hour", k: 1, cost: { c: 2 } },
  { name: "Tea-stall analysts", k: 1, cost: { n: 2 } },
  { name: "Retired colonels", k: 1, cost: { m: 1, n: 1 } },
  { name: "Night-shift coders", k: 1, cost: { c: 1, f: 1 } },
  { name: "College union", k: 2, cost: { n: 3, m: 2 } },
  { name: "Biryani rally", k: 2, cost: { c: 5 } },
  { name: "Temple queue", k: 2, cost: { f: 4, c: 1 } },
  { name: "Fan club", k: 2, cost: { n: 3, f: 2 } },
  { name: "Tractor column", k: 2, cost: { m: 4, f: 1 } },
  { name: "IT cell", k: 2, cost: { n: 4, c: 1 } },
  { name: "Mothers' march", k: 2, cost: { f: 3, n: 2 } },
  { name: "Housing society", k: 2, cost: { c: 4, m: 1 } },
  { name: "Caste sabha", k: 3, cost: { f: 4, m: 3 } },
  { name: "Trade union", k: 3, cost: { m: 5, n: 2 } },
  { name: "Farm lobby", k: 3, cost: { c: 4, f: 3 } },
  { name: "Village headmen", k: 3, cost: { c: 3, m: 2, f: 2 } }
];

CARDS.houses = [
  { name: "House of the Sun", short: "Sun", color: "#ffc02e" },
  { name: "House of the Moon", short: "Moon", color: "#f4ecdc" },
  { name: "House of the Fish", short: "Fish", color: "#2fc4b8" },
  { name: "House of the Lotus", short: "Lotus", color: "#ff7fae" },
  { name: "House of the Leaf", short: "Leaf", color: "#9bd14b" }
];

if (typeof module !== "undefined") module.exports = CARDS;
