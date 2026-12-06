import test from "node:test"
import assert from "node:assert/strict"
import { compareEnv, parseEnvKeys, rebuildEnvExample } from "../src/index.js"

test("parses keys, comments, exports, and Windows line endings", () => {
  const source = "# comment\r\nexport API_URL=https://example.test\r\nTOKEN =\"secret\"\r\nAPI_URL=overridden\r\nnot-a-key line\r\n"

  assert.deepEqual(parseEnvKeys(source), ["API_URL", "TOKEN"])
})

test("parses a UTF-8 BOM before the first key", () => {
  assert.deepEqual(parseEnvKeys("\uFEFFFIRST=value\nSECOND=value"), ["FIRST", "SECOND"])
})

test("rejects non-string input", () => {
  assert.throws(() => parseEnvKeys(null), {
    name: "TypeError",
    message: "Expected environment file contents to be a string",
  })
})

test("reports missing, extra, and shared keys in source order", () => {
  const example = "FIRST=one\nSHARED=two\nLAST=three\n"
  const actual = "SHARED=private\nEXTRA=private\nFIRST=private\n"

  assert.deepEqual(compareEnv(example, actual), {
    missing: ["LAST"],
    extra: ["EXTRA"],
    shared: ["FIRST", "SHARED"],
  })
})

test("rebuilds unique keys with blank values and no comments or secrets", () => {
  const source = '\uFEFF# private comment\r\nexport TOKEN="very-secret"\r\nTOKEN=another\r\nPORT=3000\r\nINVALID-KEY=secret\r\n'
  assert.equal(rebuildEnvExample(source), "TOKEN=\nPORT=\n")
  assert.equal(rebuildEnvExample("# nothing here\n"), "")
  assert.throws(() => rebuildEnvExample(null), TypeError)
})

test("does not interpret lines inside multiline quoted values as keys", () => {
  const source = 'CERT="first line\nFAKE=secret\nlast line"\nNEXT=real\n'
  assert.deepEqual(parseEnvKeys(source), ["CERT", "NEXT"])
  assert.equal(rebuildEnvExample(source), "CERT=\nNEXT=\n")
})

test("does not treat values or duplicate keys as differences", () => {
  const result = compareEnv("TOKEN=example\nTOKEN=again\n", "TOKEN=real-secret\n")

  assert.deepEqual(result, {
    missing: [],
    extra: [],
    shared: ["TOKEN"],
  })
})
