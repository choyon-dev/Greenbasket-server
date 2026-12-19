/** Words that say nothing about a product. */
const STOP_WORDS = new Set(
  `a about all also an and any are as at available be best buy can cook cooking do does for from get
  give good have hello help hi how i in is it list make me meal meals much my need of on or our plan
  please price product products recipe recommend sell shop shopping should show some something
  stock store suggest suggestion that the them there these this to today tomorrow us want we week
  weekly what when where which will with without would you your
  আমি আমার আমাকে আপনার আপনি কি কী কত কোন একটি এবং ও জন্য করতে করুন চাই দরকার লাগবে দাম দিন আছে`
    .split(/\s+/)
    .filter(Boolean),
);

/** Bangla words, common spellings in Latin letters, and dishes, as words used in the catalogue. */
const TRANSLATIONS: Record<string, string[]> = {
  চাল: ['rice'],
  chal: ['rice'],
  ভাত: ['rice'],
  bhat: ['rice'],
  আটা: ['atta'],
  ময়দা: ['flour'],
  ডাল: ['dal'],
  daal: ['dal'],
  lentil: ['lentil', 'dal'],
  মসুর: ['masoor'],
  মুগ: ['mung'],
  ছোলা: ['chickpea'],
  chola: ['chickpea'],
  হলুদ: ['turmeric'],
  মরিচ: ['chilli'],
  morich: ['chilli'],
  chili: ['chilli'],
  আলু: ['potato'],
  alu: ['potato'],
  aloo: ['potato'],
  পেঁয়াজ: ['onion'],
  peyaj: ['onion'],
  টমেটো: ['tomato'],
  শাক: ['spinach'],
  সবজি: ['vegetable'],
  shobji: ['vegetable'],
  ফল: ['fruit'],
  কলা: ['banana'],
  kola: ['banana'],
  আপেল: ['apple'],
  লেবু: ['lemon'],
  মাছ: ['fish'],
  mach: ['fish'],
  maach: ['fish'],
  ইলিশ: ['hilsa'],
  ilish: ['hilsa'],
  রুই: ['rui'],
  চিংড়ি: ['shrimp'],
  prawn: ['shrimp'],
  মাংস: ['meat', 'beef', 'chicken'],
  মুরগি: ['chicken'],
  murgi: ['chicken'],
  গরু: ['beef'],
  ডিম: ['egg'],
  dim: ['egg'],
  দুধ: ['milk'],
  dudh: ['milk'],
  দই: ['yoghurt'],
  doi: ['yoghurt'],
  yogurt: ['yoghurt'],
  curd: ['yoghurt'],
  মাখন: ['butter'],
  ঘি: ['ghee'],
  তেল: ['oil'],
  tel: ['oil'],
  লবণ: ['salt'],
  lobon: ['salt'],
  চিনি: ['sugar'],
  chini: ['sugar'],
  চা: ['tea'],
  cha: ['tea'],
  মুড়ি: ['muri'],
  breakfast: ['oats', 'egg', 'banana', 'milk', 'atta', 'butter', 'tea'],
  নাস্তা: ['oats', 'egg', 'banana', 'milk', 'atta', 'butter', 'tea'],
  khichuri: ['rice', 'dal', 'egg', 'ghee'],
  খিচুড়ি: ['rice', 'dal', 'egg', 'ghee'],
  biryani: ['rice', 'meat', 'chicken', 'yoghurt', 'ghee', 'onion'],
  bhorta: ['potato', 'onion', 'chilli', 'mustard'],
  ভর্তা: ['potato', 'onion', 'chilli', 'mustard'],
};

function toSingular(word: string): string {
  if (/ies$/.test(word) && word.length > 4) return word.replace(/ies$/, 'y');
  if (/(?:o|ch|sh|x|ss)es$/.test(word)) return word.slice(0, -2);
  if (/[^s]s$/.test(word) && word.length > 3) return word.slice(0, -1);
  return word;
}

/** Turns a customer's question into words that can appear in the catalogue. */
export function extractSearchTerms(question: string): string[] {
  const words =
    question
      .normalize('NFC')
      .toLowerCase()
      .match(/[\p{L}\p{M}]+/gu) ?? [];
  const terms = words
    .filter((word) => word.length > 1 && !STOP_WORDS.has(word))
    .flatMap((word) => {
      const singular = toSingular(word);
      return TRANSLATIONS[word] ?? TRANSLATIONS[singular] ?? [singular];
    });
  return [...new Set(terms)];
}
