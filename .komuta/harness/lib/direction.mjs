import { randomInt } from "node:crypto";
import { WORK } from "./project.mjs";

export const DIRECTION_FILE = `${WORK}/ux/direction.json`;

const FONTS = {
  geometric: ["outfit", "sora", "urbanist", "lexend", "unbounded"],
  warm: ["plus-jakarta-sans", "figtree", "nunito", "dm-sans", "rubik"],
  corporate: ["inter", "manrope", "onest", "instrument-sans", "work-sans", "red-hat-display"],
  grotesk: ["bricolage-grotesque", "space-grotesk", "schibsted-grotesk"],
  editorial: ["fraunces", "playfair-display", "newsreader", "source-serif-4", "lora"],
};

const HEADING_ONLY = new Set(["unbounded"]);

const HUES = [
  { name: "kırmızı", range: "20–35" },
  { name: "turuncu", range: "45–65" },
  { name: "sarı-altın", range: "75–95" },
  { name: "yeşil", range: "130–155" },
  { name: "camgöbeği", range: "185–205" },
  { name: "mavi", range: "235–255" },
  { name: "mor", range: "285–305" },
  { name: "pembe-fuşya", range: "340–360" },
];

const RADII = {
  sharp: "keskin köşeler (2–4 px), ince kenarlık, düz yüzeyler",
  medium: "orta köşeler (8–12 px), kenarlık ve tek katman gölge",
  soft: "yumuşak köşeler (16–24 px), katmanlı yumuşak gölge",
};

export const DIRECTIONS = [
  {
    id: "dark-luxe",
    name: "Koyu lüks",
    base: "koyu öncelikli: neredeyse siyah zemin (L 0.14–0.20), açık tema sıcak ya da serin gri",
    accent: "metal bir vurgu: pirinç, bakır ya da gümüş (C 0.05–0.10)",
    headings: ["editorial", "grotesk"],
    bodies: ["corporate", "geometric"],
    radii: ["sharp", "medium"],
    hue: false,
  },
  {
    id: "mono-accent",
    name: "Tek vurgulu monokrom",
    base: "serin ya da saf gri-beyaz zemin (chroma en çok 0.01), koyu temada grafit",
    accent: "tek doygun vurgu rengi (C 0.15–0.22)",
    headings: ["grotesk", "geometric", "corporate"],
    bodies: ["corporate", "warm"],
    radii: ["sharp", "medium"],
    hue: true,
  },
  {
    id: "jewel",
    name: "Mücevher tonları",
    base: "koyu zümrüt, lacivert ya da bordo yüzeyler; metin açık, açık temada bu tonun çok açığı",
    accent: "altın ya da açık bir tamamlayıcı ton",
    headings: ["editorial", "geometric"],
    bodies: ["corporate", "warm"],
    radii: ["medium", "soft"],
    hue: false,
  },
  {
    id: "editorial",
    name: "Editoryal yüksek kontrast",
    base: "kâğıt beyazı (chroma en çok 0.01, krem değil) ve mürekkep siyahı metin",
    accent: "tek parlak renk, küçük alanlarda",
    headings: ["editorial", "grotesk"],
    bodies: ["corporate", "grotesk"],
    radii: ["sharp"],
    hue: true,
  },
  {
    id: "cool-clinical",
    name: "Serin klinik",
    base: "buz beyazı ve çelik gri yüzeyler (H 220–250, C 0.005–0.02)",
    accent: "nane, camgöbeği ya da çelik mavisi",
    headings: ["corporate", "geometric"],
    bodies: ["corporate", "warm"],
    radii: ["medium", "soft"],
    hue: false,
  },
  {
    id: "vivid-playful",
    name: "Canlı oyunbaz",
    base: "koyu ya da doygun renkli zemin, bölümler arasında renk değişen bantlar",
    accent: "iki tamamlayıcı doygun renk",
    headings: ["geometric", "grotesk"],
    bodies: ["warm", "geometric"],
    radii: ["soft", "medium"],
    hue: true,
  },
];

const pick = (list, random) => list[random(list.length)];

export function drawDirection({ random = randomInt, exclude = [] } = {}) {
  const choices = DIRECTIONS.filter((d) => !exclude.includes(d.id));
  const direction = pick(choices, random);
  const heading = pick(FONTS[pick(direction.headings, random)], random);
  const bodyFonts = FONTS[pick(direction.bodies, random)].filter(
    (font) => font !== heading && !HEADING_ONLY.has(font),
  );
  const body = pick(bodyFonts, random);
  return {
    direction: direction.id,
    heading,
    body,
    radius: pick(direction.radii, random),
    hue: direction.hue ? pick(HUES, random).name : null,
    rerolled: exclude.length > 0,
  };
}

export function describeDirection(draw) {
  const direction = DIRECTIONS.find((d) => d.id === draw.direction);
  const hue = HUES.find((h) => h.name === draw.hue);
  const lines = [
    `Yön: ${direction.name}`,
    `Zemin: ${direction.base}`,
    `Vurgu: ${direction.accent}${hue ? `; ton bandı ${hue.name} (H ${hue.range})` : ""}`,
    `Başlık yazı tipi: ${draw.heading}`,
    `Metin yazı tipi: ${draw.body}`,
    `Yüzeyler: ${RADII[draw.radius]}`,
  ];
  return `${lines.join("\n")}\n`;
}

const ALL_FONTS = new Set(Object.values(FONTS).flat());

function validDraw(draw) {
  const direction = DIRECTIONS.find((d) => d.id === draw?.direction);
  return (
    Boolean(direction) &&
    ALL_FONTS.has(draw.heading) &&
    ALL_FONTS.has(draw.body) &&
    !HEADING_ONLY.has(draw.body) &&
    direction.radii.includes(draw.radius) &&
    (draw.hue === null || HUES.some((h) => h.name === draw.hue)) &&
    typeof draw.rerolled === "boolean"
  );
}

export function readDirection(project) {
  if (!project.exists(DIRECTION_FILE)) return null;
  let draw;
  try {
    draw = project.json(DIRECTION_FILE);
  } catch {
    draw = undefined;
  }
  if (!validDraw(draw))
    throw new Error(
      `${DIRECTION_FILE} is not a draw this command wrote; delete it and run it again`,
    );
  return draw;
}

export function directionFor(project, { reroll = false, random = randomInt } = {}) {
  const current = readDirection(project);
  if (current && !reroll) return { draw: current, fresh: false };
  if (current?.rerolled) throw new Error("the direction was already drawn again once; keep it");
  const draw = drawDirection({ random, exclude: current ? [current.direction] : [] });
  project.write(DIRECTION_FILE, `${JSON.stringify(draw, null, 2)}\n`);
  return { draw, fresh: true };
}
