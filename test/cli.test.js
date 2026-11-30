import test from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"

const cliPath = fileURLToPath(new URL("../bin/dotenv-diff.js", import.meta.url))

function withTempDirectory(run) {
  const directory = mkdtempSync(join(tmpdir(), "dotenv-diff-test-"))
  try {
    return run(directory)
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}

function runCli(directory, ...args) {
  return spawnSync(process.execPath, [cliPath, ...args], {
    cwd: directory,
    encoding: "utf8",
  })
}

test("CLI reports differences without printing environment values", () => {
  withTempDirectory((directory) => {
    writeFileSync(join(directory, ".env.example"), "API_KEY=example-secret\nREGION=\n")
    writeFileSync(join(directory, ".env"), "API_KEY=real-secret\nEXTRA=private-value\n")

    const result = runCli(directory)

    assert.equal(result.status, 1)
    assert.match(result.stdout, /Missing from \.env: REGION/)
    assert.match(result.stdout, /Not in \.env\.example: EXTRA/)
    assert.doesNotMatch(result.stdout, /example-secret|real-secret|private-value/)
  })
})

test("CLI emits JSON and succeeds when keys match", () => {
  withTempDirectory((directory) => {
    writeFileSync(join(directory, "template.env"), "TOKEN=placeholder\n")
    writeFileSync(join(directory, "local.env"), "TOKEN=actual-secret\n")

    const result = runCli(directory, "--example", "template.env", "--env", "local.env", "--json")

    assert.equal(result.status, 0)
    assert.deepEqual(JSON.parse(result.stdout), {
      example: "template.env",
      env: "local.env",
      matches: true,
      missing: [],
      extra: [],
      shared: ["TOKEN"],
    })
    assert.doesNotMatch(result.stdout, /actual-secret/)
  })
})

test("CLI uses exit code 2 for unreadable files and unknown options", () => {
  withTempDirectory((directory) => {
    const missingFile = runCli(directory)
    assert.equal(missingFile.status, 2)

    const unknownOption = runCli(directory, "--unexpected")
    assert.equal(unknownOption.status, 2)
    assert.match(unknownOption.stderr, /Unknown option: --unexpected/)
  })
})
