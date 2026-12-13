export const DIMENSIONS = [
  "functional",
  "domain",
  "integrations",
  "data",
  "ui",
  "infrastructure",
  "security",
  "uncertainty",
];

export const TIERS = ["S", "M", "L", "XL"];

export const BANDS = [
  { tier: "S", max: 6 },
  { tier: "M", max: 13 },
  { tier: "L", max: 19 },
  { tier: "XL", max: 24 },
];

export const MIN_CONFIDENCE = 0.6;

export function score(scores, name) {
  return scores[name]?.score ?? 0;
}

export function total(scores) {
  return DIMENSIONS.reduce((sum, name) => sum + score(scores, name), 0);
}

function atLeast(tier, floor) {
  return TIERS[Math.max(TIERS.indexOf(tier), TIERS.indexOf(floor))];
}

export function tierFor(scores) {
  const sum = total(scores);
  let tier = BANDS.find((band) => sum <= band.max).tier;
  if (DIMENSIONS.some((name) => score(scores, name) === 3)) tier = atLeast(tier, "M");
  if (score(scores, "infrastructure") === 3 || score(scores, "security") === 3)
    tier = atLeast(tier, "L");
  if (["infrastructure", "security", "integrations"].every((name) => score(scores, name) === 3))
    tier = "XL";
  return tier;
}

export function decisionFor(scores, confidence) {
  return score(scores, "uncertainty") >= 2 || confidence < MIN_CONFIDENCE ? "discovery" : "compose";
}

export function tierAtLeast(tier, floor) {
  return TIERS.indexOf(tier) >= TIERS.indexOf(floor);
}
