#!/usr/bin/env node
import { randomUUID } from "node:crypto"
import { lstat, readFile, rename, stat, unlink, writeFile } from "node:fs/promises"
import { basename, dirname, join, resolve } from "node:path"
import { compareEnv, rebuildEnvExample } from "../src/index.js"

const usage = `Usage: dotenv-key-diff [options]

Compare the keys in .env.example and .env without printing their values.

Options:
  --example <path>  Template file (default: .env.example)
  --env <path>      Local environment file (default: .env)
  --json            Print a machine-readable JSON report
  --rebuild         Create an example file with blank values from the env file
  --force           Replace an existing example file (only with --rebuild)
  --help            Show this help

Exit codes:
  0  Keys match, or example rebuilt
  1  Missing or extra keys found
  2  Invalid arguments or file operation failed`

function parseArgs(args) {
  const options = { example: ".env.example", env: ".env", json: false, rebuild: false, force: false, help: false }

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]

    if (arg === "--example" || arg === "--env") {
      const value = args[index + 1]
      if (!value || value.startsWith("--")) {
        throw new Error(`Expected a file path after ${arg}`)
      }
      options[arg === "--example" ? "example" : "env"] = value
      index += 1
    } else if (arg === "--json") {
      options.json = true
    } else if (arg === "--rebuild") {
      options.rebuild = true
    } else if (arg === "--force") {
      options.force = true
    } else if (arg === "--help" || arg === "-h") {
      options.help = true
    } else {
      throw new Error(`Unknown option: ${arg}`)
    }
  }

  if (options.force && !options.rebuild) throw new Error("--force requires --rebuild")
  if (options.rebuild && options.json) throw new Error("--json cannot be combined with --rebuild")

  return options
}

async function rebuild(options) {
  const source = await readFile(options.env, "utf8")
  const example = rebuildEnvExample(source)
  if (!example) throw new Error("No valid keys found in the environment file; nothing was written")
  if (resolve(options.env) === resolve(options.example)) {
    throw new Error("The input and example paths must be different")
  }

  if (!options.force) {
    try {
      await writeFile(options.example, example, { flag: "wx", mode: 0o600 })
    } catch (error) {
      if (error.code === "EEXIST") throw new Error("Example already exists; back it up and use --force to replace it")
      throw error
    }
  } else {
    const sourceStats = await stat(options.env)
    try {
      const destination = await lstat(options.example)
      if (destination.isSymbolicLink()) throw new Error("Refusing to replace a symbolic-link destination")
      if (!destination.isFile()) throw new Error("Example destination must be a regular file")
      if (sourceStats.dev === destination.dev && sourceStats.ino === destination.ino) {
        throw new Error("The input and example paths refer to the same file")
      }
    } catch (error) {
      if (error.code !== "ENOENT") throw error
    }

    const temporary = join(dirname(resolve(options.example)), `.${basename(options.example)}.${randomUUID()}.tmp`)
    try {
      await writeFile(temporary, example, { flag: "wx", mode: 0o600 })
      await rename(temporary, options.example)
    } finally {
      await unlink(temporary).catch((error) => {
        if (error.code !== "ENOENT") throw error
      })
    }
  }
  process.stdout.write(`Rebuilt ${options.example} with blank values.\n`)
}

async function main(args) {
  let options

  try {
    options = parseArgs(args)
  } catch (error) {
    process.stderr.write(`dotenv-key-diff: ${error.message}\n\n${usage}\n`)
    return 2
  }

  if (options.help) {
    process.stdout.write(`${usage}\n`)
    return 0
  }

  if (options.rebuild) {
    try {
      await rebuild(options)
      return 0
    } catch (error) {
      process.stderr.write(`dotenv-key-diff: ${error.message}\n`)
      return 2
    }
  }

  let exampleSource
  let envSource

  try {
    ;[exampleSource, envSource] = await Promise.all([
      readFile(options.example, "utf8"),
      readFile(options.env, "utf8"),
    ])
  } catch (error) {
    process.stderr.write(`dotenv-key-diff: ${error.message}\n`)
    return 2
  }

  const { missing, extra, shared } = compareEnv(exampleSource, envSource)
  const matches = missing.length === 0 && extra.length === 0

  if (options.json) {
    process.stdout.write(
      `${JSON.stringify({ example: options.example, env: options.env, matches, missing, extra, shared }, null, 2)}\n`,
    )
  } else if (matches) {
    process.stdout.write("Environment keys match.\n")
  } else {
    if (missing.length) {
      process.stdout.write(`Missing from ${options.env}: ${missing.join(", ")}\n`)
    }
    if (extra.length) {
      process.stdout.write(`Not in ${options.example}: ${extra.join(", ")}\n`)
    }
    process.stdout.write(`${shared.length} shared key${shared.length === 1 ? "" : "s"}.\n`)
  }

  return matches ? 0 : 1
}

process.exitCode = await main(process.argv.slice(2))
