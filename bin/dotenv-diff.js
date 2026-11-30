#!/usr/bin/env node
import { readFile } from "node:fs/promises"
import { compareEnv } from "../src/index.js"

const usage = `Usage: dotenv-key-diff [options]

Compare the keys in .env.example and .env without printing their values.

Options:
  --example <path>  Template file (default: .env.example)
  --env <path>      Local environment file (default: .env)
  --json            Print a machine-readable JSON report
  --help            Show this help

Exit codes:
  0  Keys match
  1  Missing or extra keys found
  2  Invalid arguments or files could not be read`

function parseArgs(args) {
  const options = { example: ".env.example", env: ".env", json: false, help: false }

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
    } else if (arg === "--help" || arg === "-h") {
      options.help = true
    } else {
      throw new Error(`Unknown option: ${arg}`)
    }
  }

  return options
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
