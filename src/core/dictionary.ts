export type CompressionLevel = "balanced" | "aggressive";

export interface RewriteRule {
  pattern: RegExp;
  replacement: string;
  /** Minimum level at which the rule runs. Defaults to "balanced". */
  level?: CompressionLevel;
}

function rule(
  pattern: RegExp,
  replacement: string,
  level: CompressionLevel = "balanced",
): RewriteRule {
  return { pattern, replacement, level };
}

const DAYS: ReadonlyArray<[string, string]> = [
  ["senin", "Monday"],
  ["selasa", "Tuesday"],
  ["rabu", "Wednesday"],
  ["kamis", "Thursday"],
  ["jumat", "Friday"],
  ["sabtu", "Saturday"],
  ["minggu", "Sunday"],
];

const dayRules = DAYS.map(([indonesian, english]) =>
  rule(new RegExp(`\\b(?:pada )?hari ${indonesian}\\b`, "giu"), english),
);

/**
 * Indonesian -> English phrase rules. Applied before compression, even when a
 * translation is longer, because leaving the source language is not an option.
 * Order matters: longer, more specific phrases come first.
 */
export const TRANSLATION_RULES: RewriteRule[] = [
  // Greetings and closings.
  rule(
    /^\s*selamat (?:pagi|siang|sore|malam)(?:\s+(?:bapak|ibu|kak|pak|bu)(?:\s+\p{Lu}[\p{L}]*)?)?\s*[,!.]\s*/iu,
    "",
  ),
  rule(
    /^\s*(?:halo|hai)(?:\s+(?:kak|min|semua|bapak|ibu))?\s*[,!.]\s*/iu,
    "",
  ),
  rule(
    /\s*\bterima kasih(?: banyak)?(?:\s+atas perhatian(?:\s+dan kerja samanya)?)?[.!?]*\s*$/iu,
    "",
  ),
  rule(/\bsaya harap (?:anda|kamu) baik-baik saja[.!?]?\s*/iu, ""),

  // Email and meeting phrases.
  rule(
    /\bsaya menulis (?:email ini )?untuk menanyakan[:,]?\s*(?:apakah )?(?:anda|kamu) bisa\b/iu,
    "can you",
  ),
  rule(/\bmohon konfirmasi kehadiran (?:anda|kamu)\b/iu, "confirm your attendance"),
  rule(/\bkonfirmasi kehadiran\b/iu, "confirm attendance"),
  rule(/\bmenghadiri rapat tim\b/iu, "attend team meeting"),
  rule(/\brapat tim\b/iu, "team meeting"),
  rule(/\bmenghadiri\b/iu, "attend"),
  ...dayRules,
  rule(/\bpukul (\d{1,2})[.:](\d{2})\s+pagi\b/iu, "at $1:$2 AM"),
  rule(/\bpukul (\d{1,2})[.:](\d{2})\s+(?:siang|sore)\b/iu, "at $1:$2 PM"),
  rule(/\bpukul (\d{1,2})[.:](\d{2})\b/iu, "at $1:$2"),
  rule(/\bpukul\s+/iu, "at "),
  rule(/\bsebelum\b/iu, "before"),
  rule(/\bsesudah\b/iu, "after"),

  // Casual request phrases.
  rule(/\bkopi susu\b/iu, "milk coffee"),
  rule(/\buntuk promo ([^.!?\n]+?) kami\b/iu, "for our $1 promo"),
  rule(/\bcaption instagram yang menarik\b/iu, "engaging Instagram caption"),
  rule(/\byang menarik\b/iu, "engaging"),
  rule(/\bjangan terlalu panjang\b/iu, "not too long"),
  rule(/\b(?:maksimal|maks\.?)\b/iu, "max"),
  rule(/\bkalimat\b/iu, "sentences"),
  rule(/\bsertakan\b/iu, "include"),
  rule(/\bpilihan hashtag\b/iu, "hashtag options"),

  // Coding instruction phrases.
  rule(
    /\bfungsi\s+typescript\s+untuk\s+memvalidasi\s+alamat\s+email\b/iu,
    "TypeScript email validation function",
  ),
  rule(/\bfungsi\s+harus\s+mengembalikan\b/iu, "it returns"),
  rule(
    /\btrue jika valid dan false jika tidak valid\b/iu,
    "true if valid, false if invalid",
  ),
  rule(/\bjangan gunakan library eksternal\b/iu, "no external libraries"),
  rule(/\bcukup regex\b/iu, "regex only"),
  rule(/\btulis juga unit test\b/iu, "also write unit tests"),
  rule(/\buntuk kasus\b/iu, "for"),
  rule(/\bemail valid\b/iu, "valid email"),
  rule(/\btidak valid\b/iu, "invalid"),
  rule(/\binput kosong\b/iu, "empty input"),
  rule(/\bpastikan kode dapat berjalan di\b/iu, "ensure code runs on"),
  rule(/\bpastikan\b/iu, "ensure"),
  rule(/\bkode\b/iu, "code"),

  // Polite request frames.
  rule(
    /\b(?:tolong|mohon)\s+bantu(?:kan)?\s+(?:saya|aku)\s+(?:bikin|buat|buatkan|membuat|tulis|tuliskan)\b/iu,
    "write",
  ),
  rule(/\b(?:tolong|mohon)\s+(?:buatkan|buat|bikin|tuliskan|tulis)\b/iu, "write"),
  rule(/\bmembuat\b/iu, "make"),

  // Safe word-level fallbacks. Pronouns and ambiguous prepositions are left
  // alone so the result is honestly marked partial instead of garbled.
  rule(/\bjangan gunakan\b/iu, "no"),
  rule(/\bgunakan\b/iu, "use"),
  rule(/\bjangan\b/iu, "do not"),
  rule(/\b(?:tidak|bukan)\b/iu, "not"),
  rule(/\b(?:jika|kalau)\b/iu, "if"),
  rule(/\bpilihan\b/iu, "options"),
  rule(/\bfungsi\b/iu, "function"),
  rule(/\bjuga\b/iu, "also"),
  rule(/\b(?:tuliskan|tulis)\b/iu, "write"),
  rule(/\b(?:buatkan|bikin|buat)\b/iu, "make"),
  rule(/\bdan\b/iu, "and"),
  rule(/\batau\b/iu, "or"),
  rule(/\bdengan\b/iu, "with"),
];

/**
 * English compression rules. Each is applied only when the matched text has
 * more tokens than its replacement for the active tokenizer.
 */
export const COMPRESS_RULES: RewriteRule[] = [
  // Greetings only when they are punctuation-delimited; "Hello world" stays.
  rule(
    /^\s*(?:(?:hello|hi|hey)(?:\s+there)?|good\s+(?:morning|afternoon|evening))\s*[,!.\-–—]+\s*/iu,
    "",
  ),
  // Thanks only at the very end; "a thank you note" stays.
  rule(
    /(?:\s|^)(?:thanks|thank you)(?:\s+(?:so much|a lot|again|in advance))?[.!?]*\s*$/iu,
    "",
  ),

  // Politeness and framing.
  rule(
    /\b(?:it is important to note that|it should be noted that|please note that|note that)\b[,\s]*/iu,
    "",
  ),
  rule(/\b(?:i would like you to|i['’]d like you to|i want you to|i need you to)\b\s*/iu, ""),
  rule(/\b(?:i would like to|i['’]d like to|i want to)\b\s*/iu, ""),
  rule(/\b(?:please|kindly)\b[,\s]*/iu, ""),

  // Verbose phrases.
  rule(/\bin order to\b/iu, "to"),
  rule(/\bso as to\b/iu, "to"),
  rule(/\b(?:due to|because of) the fact that\b/iu, "because"),
  rule(/\b(?:in spite of|despite) the fact that\b/iu, "although"),
  rule(/\bat this point in time\b/iu, "now"),
  rule(/\bat the present time\b/iu, "now"),
  rule(/\bin the event that\b/iu, "if"),
  rule(/\bfor the purpose of\b/iu, "for"),
  rule(/\bwith regard to\b/iu, "on"),
  rule(/\bwith respect to\b/iu, "on"),
  rule(/\bin relation to\b/iu, "on"),
  rule(/\b(?:a large|a great) number of\b/iu, "many"),
  rule(/\bthe majority of\b/iu, "most"),
  rule(/\b(?:is|are) able to\b/iu, "can"),
  rule(/\b(?:has|have) the ability to\b/iu, "can"),
  rule(/\bmake a decision\b/iu, "decide"),
  rule(/\btake into consideration\b/iu, "consider"),
  rule(/\bmake use of\b/iu, "use"),
  rule(/\bin addition\b/iu, "also"),
  rule(/\bas well as\b/iu, "and"),
  rule(/\bprior to\b/iu, "before"),
  rule(/\bon a daily basis\b/iu, "daily"),
  rule(/\bin the near future\b/iu, "soon"),
  rule(/\bdo not\b/iu, "don't"),
  rule(/\bcan not\b/iu, "can't"),

  // Multi-token -> shorter synonyms (verified against both tokenizers in tests).
  rule(/\butilization\b/iu, "use"),
  rule(/\butilizes\b/iu, "uses"),
  rule(/\butilized\b/iu, "used"),
  rule(/\butilizing\b/iu, "using"),
  rule(/\butilize\b/iu, "use"),
  rule(/\bdemonstrates\b/iu, "shows"),
  rule(/\bdemonstrated\b/iu, "shown"),
  rule(/\bdemonstrating\b/iu, "showing"),
  rule(/\bdemonstrate\b/iu, "show"),
  rule(/\bnumerous\b/iu, "many"),
  rule(/\bcommence\b/iu, "start"),
  rule(/\bassistance\b/iu, "help"),
  rule(/\bobtains\b/iu, "gets"),
  rule(/\bobtained\b/iu, "got"),
  rule(/\bobtain\b/iu, "get"),
  rule(/\bproviding\b/iu, "giving"),
  rule(/\bregarding\b/iu, "about"),
  rule(/\bsubsequently\b/iu, "then"),
  rule(/\bnevertheless\b/iu, "but"),
  rule(/\bfurthermore\b/iu, "also"),
  rule(/\btherefore\b/iu, "so"),
  rule(/\bconsequently\b/iu, "so"),

  // Aggressive only.
  rule(
    /\b(?:very|really|actually|basically|simply|quite|literally|honestly)\b[ \t]*/iu,
    "",
    "aggressive",
  ),
  rule(/\b(?:a|an|the)\b[ \t]+/iu, "", "aggressive"),
];
