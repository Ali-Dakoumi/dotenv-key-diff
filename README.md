# dotenv-key-diff

Compare the variable names in `.env.example` with `.env` to catch missing or stale configuration keys. Values are never displayed.

## Use it from the command line

```sh
npx dotenv-key-diff
```

By default, it reads `.env.example` and `.env` from the current directory. You can choose other files and produce JSON for scripts or CI:

```sh
npx dotenv-key-diff --example .env.example --env .env.local
npx dotenv-key-diff --json
```

Exit codes: `0` when keys match, `1` when keys are missing or extra, and `2` when an option or file is invalid. The tool compares key names only; it does not validate values or load them into your process.

## Rebuild an example file

Generate an example from your local environment file, with every value blank:

```sh
npx dotenv-key-diff --rebuild
npx dotenv-key-diff --rebuild --env .env.local --example .env.example
```

The command creates the example only if it does not already exist. To replace an existing example, first back it up, then use `--rebuild --force`. Rebuilding replaces the entire file: existing comments, example values, and keys not in the source are removed. It refuses to overwrite the input file or a symbolic-link destination, and refuses an input with no valid keys. It never copies values or comments from the input. Key names themselves may reveal sensitive information, so review the generated file before committing it.

`--json` applies only to comparison; it cannot be combined with `--rebuild`. Rebuild exits with `0` on success or `2` on invalid arguments or file errors.

## Use it as a library

```js
import { compareEnv, parseEnvKeys, rebuildEnvExample } from "dotenv-key-diff"

const result = compareEnv(
  "DATABASE_URL=\nPUBLIC_API_URL=\n",
  "DATABASE_URL=postgres://...\n",
)

console.log(result.missing) // ["PUBLIC_API_URL"]
```

`compareEnv(exampleSource, envSource)` returns `missing`, `extra`, and `shared` key arrays. `parseEnvKeys(source)` returns unique valid environment variable names in the order they first appear. Blank lines, comments, and malformed assignments are ignored; `export KEY=value` and multiline quoted values are supported. `rebuildEnvExample(source)` returns a string of unique `KEY=` lines, or an empty string when there are no keys. It does not write files.

## Development

Requires Node.js 20 or newer. There are no runtime or development dependencies.

```sh
npm run check
```

This runs the unit suite, checks JavaScript syntax, and verifies that the npm package tarball contains the expected files. There are no runtime or development dependencies.

## Interactive playground

Run the browser-only comparison playground with:

```sh
npm run preview
```

Open `http://localhost:4173`. The page imports the package source directly, compares only key names, and keeps all input in browser memory. The preview server only serves the playground page and library module; it does not expose the rest of the repository. The playground is included in the GitHub repository, not in the published npm package.

## License

MIT
