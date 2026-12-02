// Durable Object holding the app's documents (SQLite-backed storage, free plan).
// The Worker talks to it over fetch; see client functions below.
import type { Env } from '../env';
import { allDocs, DocError, type DocStorage, deleteDoc, getDoc, patchDoc, putDoc } from './docs';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

export async function handleStoreRequest(st: DocStorage, request: Request): Promise<Response> {
  const url = new URL(request.url);
  try {
    if (url.pathname === '/all' && request.method === 'GET') {
      return json({ docs: await allDocs(st, url.searchParams.get('lite') === '1') });
    }
    if (url.pathname === '/doc') {
      if (request.method === 'GET')
        return json({ doc: (await getDoc(st, url.searchParams.get('path') ?? '')) ?? null });
      if (request.method === 'DELETE') {
        await deleteDoc(st, url.searchParams.get('path'));
        return json({ ok: true });
      }
      const body = (await request.json().catch(() => null)) as {
        path?: unknown;
        data?: unknown;
        merge?: unknown;
      } | null;
      if (request.method === 'PUT') {
        await putDoc(st, body?.path, body?.data);
        return json({ ok: true });
      }
      if (request.method === 'PATCH') {
        return json({ ok: true, doc: await patchDoc(st, body?.path, body?.merge) });
      }
    }
    return json({ error: 'not_found' }, 404);
  } catch (err) {
    if (err instanceof DocError) return json({ error: err.code, message: err.message }, 400);
    return json({ error: 'store_error', message: String((err as Error)?.message ?? err) }, 500);
  }
}

export class AppStore {
  constructor(private readonly state: DurableObjectState) {}

  fetch(request: Request): Promise<Response> {
    return handleStoreRequest(this.state.storage as unknown as DocStorage, request);
  }
}

/** Client used by the Worker: one store for the single owner. */
export function appStore(env: Env) {
  const stub = env.APPSTORE.get(env.APPSTORE.idFromName('main'));
  const call = async (path: string, init?: RequestInit): Promise<Record<string, unknown>> => {
    const res = await stub.fetch(`https://store${path}`, init);
    const body = (await res.json()) as Record<string, unknown>;
    if (!res.ok) {
      const err = new Error(String(body.message ?? body.error ?? res.status)) as Error & {
        code?: string;
        status?: number;
      };
      err.code = String(body.error ?? 'store_error');
      err.status = res.status;
      throw err;
    }
    return body;
  };
  const send = (method: string, body: unknown) =>
    call('/doc', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  return {
    all: async (lite = false) =>
      (await call(lite ? '/all?lite=1' : '/all')).docs as Record<string, unknown>,
    get: async (path: string) => (await call(`/doc?path=${encodeURIComponent(path)}`)).doc,
    put: (path: string, data: unknown) => send('PUT', { path, data }),
    patch: async (path: string, merge: Record<string, unknown>) =>
      (await send('PATCH', { path, merge })).doc as Record<string, unknown>,
    delete: (path: string) => call(`/doc?path=${encodeURIComponent(path)}`, { method: 'DELETE' }),
  };
}
