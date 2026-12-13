export function mergeModels(base, override) {
  if (!override) return base;
  const platforms = { ...base.platforms };
  for (const [id, levels] of Object.entries(override.platforms ?? {}))
    platforms[id] = { ...platforms[id], ...levels };
  return { ...base, ...override, platforms };
}
