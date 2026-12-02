import type { DocStorage } from '../../src/app/docs';

/** In-memory stand-in for Durable Object storage. */
export function memStorage(): DocStorage & { map: Map<string, unknown> } {
  const map = new Map<string, unknown>();
  return {
    map,
    get: async <T>(k: string) => structuredClone(map.get(k)) as T | undefined,
    put: async <T>(k: string, v: T) => {
      map.set(k, structuredClone(v));
    },
    delete: async (k: string) => map.delete(k),
    list: async <T>({ prefix }: { prefix: string }) =>
      new Map([...map].filter(([k]) => k.startsWith(prefix)).sort()) as Map<string, T>,
  };
}
