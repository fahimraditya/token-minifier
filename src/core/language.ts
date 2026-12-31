export type LanguageCode =
  | "id"
  | "en"
  | "es"
  | "fr"
  | "de"
  | "pt"
  | "it"
  | "nl"
  | "ja"
  | "ko"
  | "zh"
  | "ar"
  | "ru"
  | "other"
  | "unknown";

export interface LanguageInfo {
  code: LanguageCode;
  label: string;
  confidence: "low" | "medium" | "high";
}

const LABELS: Record<LanguageCode, string> = {
  id: "Indonesian",
  en: "English",
  es: "Spanish",
  fr: "French",
  de: "German",
  pt: "Portuguese",
  it: "Italian",
  nl: "Dutch",
  ja: "Japanese",
  ko: "Korean",
  zh: "Chinese",
  ar: "Arabic",
  ru: "Russian",
  other: "Other language",
  unknown: "Unknown",
};

const STOPWORDS: Partial<Record<LanguageCode, Set<string>>> = {
  en: words(
    "a an the and or but if then than so to of in on at by for with from as is are was were be been am do does did not no can't won't should would could will can may might must have has had this that these those it its my your our their his her me you we they i he she them us who what when where why how write fix make create explain summarize translate list give find help show build add remove delete update check return use run test please need want like just also only into about after before over under again more most some any each every all both few other such own same too very",
  ),
  id: words(
    "yang dan di ke dari untuk dengan pada dalam adalah ialah ini itu atau juga saya aku kamu anda kami kita mereka dia tidak tak jangan bisa dapat harus akan sudah belum sedang tolong mohon bantu buat buatkan bikin tulis tuliskan jelaskan minta ingin mau perlu agar supaya biar karena jika kalau bila maka oleh sebagai lebih paling sangat banyak sedikit apa apakah bagaimana mengapa kenapa kapan dimana mana siapa hari pukul terima kasih halo hai selamat pagi siang sore malam kak min pak bu bapak ibu mas mbak dong ya saja jadi berjalan pastikan pilihan kalimat sertakan maksimal eksternal kosong rapat kehadiran menghadiri konfirmasi harap menulis menanyakan",
  ),
  es: words(
    "el la los las un una unos unas de del al a en y o que como por para con sin sobre entre es son está están ser estar mi mis tu tus su sus nuestro nuestra lo le les se me te nos os muy más pero si no hola gracias favor escribe escribe haz ayúdame ayudame necesito quiero puede puedes puedo cuando donde porque también este esta estos estas",
  ),
  fr: words(
    "le la les un une des de du au aux et ou que qui quoi comme pour par avec sans sur entre est sont être avoir je tu il elle nous vous ils elles mon ma mes ton ta tes son sa ses ce cet cette ces ne pas plus mais si merci bonjour plaît écrire aide besoin veux peux quand où parce aussi",
  ),
  de: words(
    "der die das den dem des ein eine einen einem einer eines und oder aber wenn dann als wie für mit von zu im in am auf aus bei nach über unter ist sind war waren sein haben hat hatte ich du er sie es wir ihr mein meine dein deine nicht kein keine bitte danke hallo schreibe hilf brauche möchte kann können wo weil auch noch nur sehr",
  ),
  pt: words(
    "o a os as um uma uns umas de do da dos das em no na nos nas e ou que como para por com sem sobre entre é são está estão ser estar meu minha meus minhas teu tua seu sua nosso nossa me te se muito mais mas não olá obrigado obrigada favor escreva preciso quero pode posso quando onde porque também este esta estes estas",
  ),
  it: words(
    "il lo la i gli le un uno una di del della dei degli delle a al alla in nel nella e o che come per con senza su tra fra è sono essere avere io tu lui lei noi voi loro mio mia miei mie tuo tua suo sua nostro nostra non più ma se ciao grazie favore scrivi aiuta bisogno voglio posso quando dove perché anche questo questa",
  ),
  nl: words(
    "de het een en of maar als dan voor met van naar op in aan bij uit over onder is zijn was waren worden heeft hebben ik jij hij zij wij jullie mijn jouw haar ons niet geen graag bedankt hoi hallo schrijf help nodig wil kan kun wanneer waar omdat ook nog zeer",
  ),
};

const RESIDUAL_INDONESIAN = words(
  "yang untuk dengan tidak jangan saya anda kami tolong mohon bisa harus sudah belum dari adalah atau juga agar supaya karena kalau jika maka oleh sebagai lebih paling sangat banyak sedikit apakah bagaimana mengapa kenapa kapan dimana siapa pukul terima kasih halo selamat pagi siang sore malam ingin mau buatkan tuliskan jelaskan fungsi kalimat pilihan sertakan maksimal eksternal kosong pastikan dapat berjalan kehadiran menghadiri menanyakan menulis harap baik-baik saja atas kerja samanya bikin ini itu pada dalam",
);

function words(list: string): Set<string> {
  return new Set(list.split(" "));
}

function tokenize(text: string): string[] {
  return text.toLowerCase().match(/\p{L}+/gu) ?? [];
}

function info(
  code: LanguageCode,
  confidence: LanguageInfo["confidence"],
): LanguageInfo {
  return { code, label: LABELS[code], confidence };
}

export function detectLanguage(text: string): LanguageInfo {
  if (!text.trim()) return info("unknown", "low");

  const kana = text.match(/[\u3040-\u30ff]/g)?.length ?? 0;
  if (kana > 0) return info("ja", kana > 1 ? "high" : "low");

  const hangul = text.match(/[\uac00-\ud7af\u1100-\u11ff]/g)?.length ?? 0;
  if (hangul > 0) return info("ko", hangul > 1 ? "high" : "low");

  const han = text.match(/[\u3400-\u4dbf\u4e00-\u9fff]/g)?.length ?? 0;
  if (han > 0) return info("zh", han > 1 ? "high" : "low");

  if (/[\u0600-\u06ff]/.test(text)) return info("ar", "high");
  if (/[\u0400-\u04ff]/.test(text)) return info("ru", "high");
  if (/[\u0590-\u05ff\u0900-\u097f\u0e00-\u0e7f]/.test(text)) {
    return info("other", "low");
  }

  const tokens = tokenize(text);
  const scores: Array<[LanguageCode, number]> = [];
  for (const [code, stopwords] of Object.entries(STOPWORDS)) {
    let score = 0;
    for (const token of tokens) {
      if (stopwords.has(token)) score += 1;
    }
    if (score > 0) scores.push([code as LanguageCode, score]);
  }
  scores.sort((a, b) => b[1] - a[1]);

  const [top, second] = scores;
  if (!top || (second && second[1] === top[1])) return info("unknown", "low");

  const confidence =
    top[1] >= 4 ? "high" : top[1] >= 2 ? "medium" : "low";
  return info(top[0], confidence);
}

export function hasResidualIndonesian(text: string): boolean {
  return tokenize(text).some((token) => RESIDUAL_INDONESIAN.has(token));
}
