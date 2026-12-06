import test from "node:test"
import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { linkSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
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

test("CLI rebuilds a new example with keys only", () => {
  withTempDirectory((directory) => {
    writeFileSync(join(directory, "local.env"), '# private\nexport TOKEN="secret"\nMULTI="a\nFAKE=secret\nz"\nTOKEN=duplicate\n')
    const result = runCli(directory, "--rebuild", "--env", "local.env", "--example", "template.env")
    assert.equal(result.status, 0)
    assert.equal(readFileSync(join(directory, "template.env"), "utf8"), "TOKEN=\nMULTI=\n")
    assert.doesNotMatch(result.stdout + result.stderr, /secret|private/)
  })
})

test("CLI refuses existing examples unless explicitly forced", () => {
  withTempDirectory((directory) => {
    writeFileSync(join(directory, ".env"), "TOKEN=secret\n")
    writeFileSync(join(directory, ".env.example"), "# keep me\nOLD=example\n")
    const refused = runCli(directory, "--rebuild")
    assert.equal(refused.status, 2)
    assert.match(refused.stderr, /already exists/)
    assert.equal(readFileSync(join(directory, ".env.example"), "utf8"), "# keep me\nOLD=example\n")
    const forced = runCli(directory, "--rebuild", "--force")
    assert.equal(forced.status, 0)
    assert.equal(readFileSync(join(directory, ".env.example"), "utf8"), "TOKEN=\n")
  })
})

test("CLI refuses to overwrite the source or a hard-linked destination", () => {
  withTempDirectory((directory) => {
    const source = join(directory, ".env")
    writeFileSync(source, "TOKEN=secret\n")
    linkSync(source, join(directory, "hardlink"))
    for (const destination of [".env", "hardlink"]) {
      const result = runCli(directory, "--rebuild", "--force", "--example", destination)
      assert.equal(result.status, 2, destination)
      assert.equal(readFileSync(source, "utf8"), "TOKEN=secret\n")
    }
  })
})

test("CLI refuses to overwrite a symbolic-link destination", (t) => {
  withTempDirectory((directory) => {
    const source = join(directory, ".env")
    writeFileSync(source, "TOKEN=secret\n")
    try {
      symlinkSync(source, join(directory, "symlink"))
    } catch (error) {
      if (process.platform === "win32" && (error.code === "EPERM" || error.code === "EACCES")) {
        t.skip("Creating symbolic links is not permitted on this Windows system")
        return
      }
      throw error
    }
    const result = runCli(directory, "--rebuild", "--force", "--example", "symlink")
    assert.equal(result.status, 2)
    assert.equal(readFileSync(source, "utf8"), "TOKEN=secret\n")
  })
})

test("CLI rejects empty sources and incompatible rebuild options", () => {
  withTempDirectory((directory) => {
    writeFileSync(join(directory, ".env"), "# no variables\n")
    writeFileSync(join(directory, ".env.example"), "KEEP=example\n")
    assert.equal(runCli(directory, "--rebuild", "--force").status, 2)
    assert.equal(readFileSync(join(directory, ".env.example"), "utf8"), "KEEP=example\n")
    assert.equal(runCli(directory, "--rebuild", "--json").status, 2)
    assert.equal(runCli(directory, "--force").status, 2)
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
