export const APP_DEVELOPERS = ["fullstack-dev", "backend-dev", "frontend-dev"];
export const DISCOVERY_ROLES = ["orchestrator", "product-analyst"];
export const ALWAYS = ["orchestrator", "reviewer"];
export const DEVELOPER_SECTION = "dev-notes";
export const SPEC_OWNERS = { quick: "orchestrator", standard: "product-analyst", full: "planner" };

export function specOwner(team) {
  return SPEC_OWNERS[team?.ceremony] ?? null;
}

function staticPrefix(glob) {
  const index = glob.search(/[*?]/);
  return index === -1 ? null : glob.slice(0, index);
}

export function globsOverlap(a, b, matches) {
  const [pa, pb] = [staticPrefix(a), staticPrefix(b)];
  if (pa === null && pb === null) return a === b;
  if (pa === null) return matches(a, [b]);
  if (pb === null) return matches(b, [a]);
  return pa.startsWith(pb) || pb.startsWith(pa);
}

export function ownersOf(path, roles, { generated = [], exempt = [], matches }) {
  if (matches(path, exempt)) return { exempt: true, owners: [] };
  const owners = [...roles]
    .filter(([, role]) => matches(path, role.permissions?.write ?? []))
    .map(([id]) => id);
  if (generated.includes(path) && !owners.includes("orchestrator")) owners.push("orchestrator");
  return { exempt: false, owners };
}
