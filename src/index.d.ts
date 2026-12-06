export type EnvComparison = {
  missing: string[]
  extra: string[]
  shared: string[]
}

export function parseEnvKeys(source: string): string[]

export function rebuildEnvExample(envSource: string): string

export function compareEnv(exampleSource: string, envSource: string): EnvComparison
