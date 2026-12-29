import fs from 'node:fs'

export interface EntryServerModule {
  render: (url: string, manifest: Record<string, string[]>) => Promise<[string, string]>
}

export function loadSsrManifest(filePath: string): Record<string, string[]> {
  return JSON.parse(fs.readFileSync(filePath, 'utf8')) as Record<string, string[]>
}

export async function importDistModule<T>(specifier: string): Promise<T> {
  return await import(specifier) as T
}
