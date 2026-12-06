const ENV_KEY_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/

export function parseEnvKeys(source) {
  if (typeof source !== "string") {
    throw new TypeError("Expected environment file contents to be a string")
  }

  const keys = new Set()
  const normalizedSource = source.replace(/^\uFEFF/, "")

  let quote = null
  let escaped = false

  for (const rawLine of normalizedSource.split(/\r?\n/)) {
    let value = rawLine

    if (!quote) {
      let line = rawLine.trim()
      if (!line || line.startsWith("#")) continue
      line = line.replace(/^export\s+/, "")

      const equalsIndex = line.indexOf("=")
      if (equalsIndex === -1) continue

      const key = line.slice(0, equalsIndex).trim()
      if (!ENV_KEY_PATTERN.test(key)) continue
      keys.add(key)
      value = line.slice(equalsIndex + 1).trimStart()
      if (value[0] !== '"' && value[0] !== "'") continue
      quote = value[0]
      value = value.slice(1)
    }

    for (const character of value) {
      if (escaped) {
        escaped = false
      } else if (character === "\\" && quote === '"') {
        escaped = true
      } else if (character === quote) {
        quote = null
        break
      }
    }
    escaped = false
  }

  return [...keys]
}

export function rebuildEnvExample(envSource) {
  const keys = parseEnvKeys(envSource)
  return keys.length ? `${keys.map((key) => `${key}=`).join("\n")}\n` : ""
}

export function compareEnv(exampleSource, envSource) {
  const expectedKeys = parseEnvKeys(exampleSource)
  const actualKeys = parseEnvKeys(envSource)
  const actualSet = new Set(actualKeys)
  const expectedSet = new Set(expectedKeys)

  return {
    missing: expectedKeys.filter((key) => !actualSet.has(key)),
    extra: actualKeys.filter((key) => !expectedSet.has(key)),
    shared: expectedKeys.filter((key) => actualSet.has(key)),
  }
}
