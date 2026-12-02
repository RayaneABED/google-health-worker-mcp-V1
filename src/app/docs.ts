// Document store behind the owner's phone app: one JSON document per path,
// kept in a single Durable Object so every read is consistent.
//
//   days/YYYY-MM-DD   one day: checks, body, money, faith, gym, analysis
//   tasks/<id>        one task
//   runs/<id>         one run or walk recorded with the phone GPS (or notes on a Fitbit one)
//   questions/<id>    a question to the coach, and its answer
//   progress/<name>   progress in a learning path (e.g. progress/faith)
//   config/main       settings (prayer angles, goal weight, height…)

export const PATH_RE =
  /^(days\/\d{4}-\d{2}-\d{2}|(tasks|runs|questions)\/[A-Za-z0-9_-]{1,64}|progress\/[a-z]{1,32}|config\/main)$/;
export const MAX_DOC_CHARS = 120_000;
const PREFIX = 'doc:';

/** The part of Durable Object storage this module uses (easy to fake in tests). */
export interface DocStorage {
  get<T = unknown>(key: string): Promise<T | undefined>;
  put<T = unknown>(key: string, value: T): Promise<void>;
  delete(key: string): Promise<boolean>;
  list<T = unknown>(options: { prefix: string }): Promise<Map<string, T>>;
}

export class DocError extends Error {
  constructor(
    readonly code: 'bad_path' | 'bad_data' | 'too_large',
    message: string,
  ) {
    super(message);
  }
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export function checkPath(path: unknown): string {
  if (typeof path !== 'string' || !PATH_RE.test(path)) {
    throw new DocError(
      'bad_path',
      'path must be days/YYYY-MM-DD, tasks/<id>, runs/<id>, questions/<id>, progress/<name> or config/main',
    );
  }
  return path;
}

export function checkData(data: unknown): Record<string, unknown> {
  if (!isObj(data)) throw new DocError('bad_data', 'data must be a JSON object');
  if (JSON.stringify(data).length > MAX_DOC_CHARS) {
    throw new DocError('too_large', `document over ${MAX_DOC_CHARS} characters`);
  }
  return data;
}

/** Every document; with `lite`, runs come without their GPS points (fetch one run for those). */
export async function allDocs(st: DocStorage, lite = false): Promise<Record<string, unknown>> {
  const map = await st.list<unknown>({ prefix: PREFIX });
  const out: Record<string, unknown> = {};
  for (const [key, value] of map) {
    const path = key.slice(PREFIX.length);
    if (lite && path.startsWith('runs/') && isObj(value) && 'points' in value) {
      const { points: _points, ...rest } = value;
      out[path] = { ...rest, hasPoints: Array.isArray(_points) && _points.length > 1 };
    } else out[path] = value;
  }
  return out;
}

export async function getDoc(st: DocStorage, path: string): Promise<unknown> {
  return st.get(PREFIX + checkPath(path));
}

export async function putDoc(st: DocStorage, path: unknown, data: unknown): Promise<void> {
  await st.put(PREFIX + checkPath(path), checkData(data));
}

export async function deleteDoc(st: DocStorage, path: unknown): Promise<void> {
  await st.delete(PREFIX + checkPath(path));
}

/**
 * Merges `patch` into a document: top-level keys are replaced, except that a
 * plain object merges one level deep into an existing plain object, so
 * `{ body: { comment } }` keeps `body.weight`. A null value deletes the key.
 */
export function mergeDoc(
  existing: Record<string, unknown>,
  patch: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...existing };
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) delete out[k];
    else if (isObj(v) && isObj(out[k])) out[k] = { ...(out[k] as Record<string, unknown>), ...v };
    else out[k] = v;
  }
  return out;
}

export async function patchDoc(
  st: DocStorage,
  path: unknown,
  patch: unknown,
): Promise<Record<string, unknown>> {
  const p = checkPath(path);
  const current = await st.get<unknown>(PREFIX + p);
  const base = isObj(current) ? current : {};
  const next = checkData(mergeDoc(base, checkData(patch)));
  await st.put(PREFIX + p, next);
  return next;
}
