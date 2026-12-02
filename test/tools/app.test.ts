import { describe, expect, it } from 'vitest';
import { handleStoreRequest } from '../../src/app/store';
import type { Env } from '../../src/env';
import { registerAppTools } from '../../src/tools/app';
import { memStorage } from '../helpers/mem-storage';
import { createMockEnv } from '../helpers/mock-env';

type Handler = (args: Record<string, unknown>) => Promise<{ content: Array<{ text: string }> }>;

function setup() {
  const st = memStorage();
  const ns = {
    idFromName: () => 'main',
    get: () => ({
      fetch: (url: string, init?: RequestInit) => handleStoreRequest(st, new Request(url, init)),
    }),
  } as unknown as DurableObjectNamespace;
  const env = createMockEnv({}, { APPSTORE: ns }) as Env;
  const tools: Record<string, Handler> = {};
  const server = { registerTool: (name: string, _def: unknown, fn: Handler) => (tools[name] = fn) };
  registerAppTools(server as never, env);
  const store = (method: string, path: string, body?: unknown) =>
    handleStoreRequest(
      st,
      new Request(`https://store${path}`, {
        method,
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    );
  return { tools, store };
}

describe('app tools', () => {
  it('writes a run analysis and a question answer through app_write_day targets', async () => {
    const { tools, store } = setup();
    await store('PUT', '/doc', {
      path: 'runs/app-1',
      data: { start: '2026-12-05T18:10:00Z', dist: 4200 },
    });
    await store('PUT', '/doc', {
      path: 'questions/q1',
      data: { q: 'Pourquoi ?', ctx: 'metric:hrv' },
    });
    const write = tools.app_write_day as Handler;
    await write({ date: '2026-12-05', analysis: 'Belle sortie.', analysisBy: 'run:app-1' });
    await write({ date: '2026-12-05', analysis: 'Parce que.', analysisBy: 'question:q1' });
    const all = (await (await store('GET', '/all')).json()) as {
      docs: Record<string, Record<string, unknown>>;
    };
    expect(all.docs['runs/app-1']?.analysis).toMatchObject({ text: 'Belle sortie.', by: 'Claude' });
    expect(all.docs['questions/q1']).toMatchObject({ q: 'Pourquoi ?', answer: 'Parce que.' });
    expect(all.docs['days/2026-12-05']).toBeUndefined();
  });

  it('still writes the evening analysis into the day', async () => {
    const { tools, store } = setup();
    await (tools.app_write_day as Handler)({ date: '2026-12-05', analysis: 'Journée solide.' });
    const all = (await (await store('GET', '/all')).json()) as {
      docs: Record<string, Record<string, unknown>>;
    };
    expect(all.docs['days/2026-12-05']?.analysis).toMatchObject({ text: 'Journée solide.' });
  });

  it('annotates runs and questions with app_annotate', async () => {
    const { tools, store } = setup();
    await store('PUT', '/doc', { path: 'questions/q2', data: { q: 'Et ?' } });
    await (tools.app_annotate as Handler)({ kind: 'question', id: 'q2', text: 'Réponse.' });
    const all = (await (await store('GET', '/all')).json()) as {
      docs: Record<string, Record<string, unknown>>;
    };
    expect(all.docs['questions/q2']).toMatchObject({ answer: 'Réponse.' });
  });
});
