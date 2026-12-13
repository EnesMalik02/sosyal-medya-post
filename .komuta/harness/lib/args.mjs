export class UsageError extends Error {}

export function parseArgs(argv, spec) {
  const options = {};
  const rest = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith("--")) {
      rest.push(arg);
      continue;
    }
    const name = arg.slice(2);
    if (!(name in spec)) throw new UsageError(`unknown option ${arg}`);
    if (spec[name] === "value") {
      if (i + 1 >= argv.length || argv[i + 1].startsWith("--"))
        throw new UsageError(`${arg} needs a value`);
      options[name] = argv[(i += 1)];
    } else options[name] = true;
  }
  return { options, rest };
}

export function noArguments(rest) {
  if (rest.length) throw new UsageError(`unexpected argument ${rest[0]}`);
}
