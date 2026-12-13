const META = new Set(["$schema", "$id", "title", "description", "definitions", "$comment"]);

const TYPES = {
  object: (v) => v !== null && typeof v === "object" && !Array.isArray(v),
  array: Array.isArray,
  string: (v) => typeof v === "string",
  integer: Number.isInteger,
  number: (v) => typeof v === "number" && Number.isFinite(v),
  boolean: (v) => typeof v === "boolean",
  null: (v) => v === null,
};

function same(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function join(path, key) {
  return typeof key === "number" ? `${path}[${key}]` : `${path}.${key}`;
}

function resolve(root, ref) {
  const match = /^#\/definitions\/([A-Za-z0-9_-]+)$/.exec(ref);
  const target = match && root.definitions?.[match[1]];
  if (!target) throw new Error(`unresolvable $ref "${ref}"`);
  return target;
}

const KEYWORDS = {
  type(schema, value) {
    const names = [].concat(schema.type);
    return names.some((name) => TYPES[name](value)) ? null : `must be ${names.join(" or ")}`;
  },
  enum: (schema, value) =>
    schema.enum.some((item) => same(item, value))
      ? null
      : `must be one of ${schema.enum.map((v) => JSON.stringify(v)).join(", ")}`,
  const: (schema, value) =>
    same(schema.const, value) ? null : `must be ${JSON.stringify(schema.const)}`,
  minLength: (schema, value) =>
    typeof value !== "string" || [...value].length >= schema.minLength
      ? null
      : `must have at least ${schema.minLength} characters`,
  maxLength: (schema, value) =>
    typeof value !== "string" || [...value].length <= schema.maxLength
      ? null
      : `must have at most ${schema.maxLength} characters`,
  pattern: (schema, value) =>
    typeof value !== "string" || new RegExp(schema.pattern, "u").test(value)
      ? null
      : `must match ${schema.pattern}`,
  minimum: (schema, value) =>
    typeof value !== "number" || value >= schema.minimum ? null : `must be >= ${schema.minimum}`,
  maximum: (schema, value) =>
    typeof value !== "number" || value <= schema.maximum ? null : `must be <= ${schema.maximum}`,
  exclusiveMinimum: (schema, value) =>
    typeof value !== "number" || value > schema.exclusiveMinimum
      ? null
      : `must be > ${schema.exclusiveMinimum}`,
  minItems: (schema, value) =>
    !Array.isArray(value) || value.length >= schema.minItems
      ? null
      : `must have at least ${schema.minItems} items`,
  maxItems: (schema, value) =>
    !Array.isArray(value) || value.length <= schema.maxItems
      ? null
      : `must have at most ${schema.maxItems} items`,
  uniqueItems: (schema, value) =>
    !schema.uniqueItems ||
    !Array.isArray(value) ||
    new Set(value.map((v) => JSON.stringify(v))).size === value.length
      ? null
      : "must not contain duplicate items",
  required: (schema, value) => {
    if (!TYPES.object(value)) return null;
    const missing = schema.required.filter(
      (key) => !Object.prototype.hasOwnProperty.call(value, key),
    );
    return missing.length ? `is missing ${missing.join(", ")}` : null;
  },
};

const STRUCTURAL = new Set(["properties", "additionalProperties", "items", "$ref"]);

export function checkSchema(schema, path = "#") {
  if (!TYPES.object(schema)) throw new Error(`${path}: schema must be an object`);
  for (const key of Object.keys(schema)) {
    if (!META.has(key) && !STRUCTURAL.has(key) && !KEYWORDS[key])
      throw new Error(`${path}: unsupported schema keyword "${key}"`);
  }
  for (const [name, child] of Object.entries(schema.properties ?? {}))
    checkSchema(child, `${path}/properties/${name}`);
  for (const [name, child] of Object.entries(schema.definitions ?? {}))
    checkSchema(child, `${path}/definitions/${name}`);
  if (TYPES.object(schema.items)) checkSchema(schema.items, `${path}/items`);
  if (TYPES.object(schema.additionalProperties))
    checkSchema(schema.additionalProperties, `${path}/additionalProperties`);
}

function walk(root, schema, value, path, errors) {
  if (schema.$ref) {
    walk(root, resolve(root, schema.$ref), value, path, errors);
    return;
  }
  for (const [key, check] of Object.entries(KEYWORDS)) {
    if (!Object.hasOwn(schema, key)) continue;
    const message = check(schema, value);
    if (message) {
      errors.push({ path, message });
      if (key === "type") return;
    }
  }
  if (TYPES.object(value)) walkObject(root, schema, value, path, errors);
  if (Array.isArray(value) && TYPES.object(schema.items)) {
    value.forEach((item, index) => walk(root, schema.items, item, join(path, index), errors));
  }
}

function walkObject(root, schema, value, path, errors) {
  const properties = schema.properties ?? {};
  for (const [key, item] of Object.entries(value)) {
    if (Object.hasOwn(properties, key)) walk(root, properties[key], item, join(path, key), errors);
    else if (schema.additionalProperties === false)
      errors.push({ path: join(path, key), message: "is not allowed" });
    else if (TYPES.object(schema.additionalProperties))
      walk(root, schema.additionalProperties, item, join(path, key), errors);
  }
}

export function validate(schema, value) {
  const errors = [];
  walk(schema, schema, value, "$", errors);
  return errors;
}
