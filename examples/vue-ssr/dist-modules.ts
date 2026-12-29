export interface SsrManifestModule {
  default: Record<string, string[]>
}

export interface EntryServerModule {
  render: (url: string, manifest: SsrManifestModule | Record<string, string[]>) => Promise<[string, string]>
}

export async function importDistModule<T>(specifier: string): Promise<T> {
  return await import(specifier) as T
}
