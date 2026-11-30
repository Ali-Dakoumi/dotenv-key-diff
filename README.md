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

## Use it as a library

```js
import { compareEnv, parseEnvKeys } from "dotenv-key-diff"

const result = compareEnv(
  "DATABASE_URL=\nPUBLIC_API_URL=\n",
  "DATABASE_URL=postgres://...\n",
)

console.log(result.missing) // ["PUBLIC_API_URL"]
```

`compareEnv(exampleSource, envSource)` returns `missing`, `extra`, and `shared` key arrays. `parseEnvKeys(source)` returns unique valid environment variable names in the order they first appear. Blank lines, comments, and malformed assignments are ignored; `export KEY=value` is supported.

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
