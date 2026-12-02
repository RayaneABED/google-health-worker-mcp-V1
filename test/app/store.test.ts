import { describe, expect, it } from 'vitest';
import { checkPath, type DocStorage, mergeDoc } from '../../src/app/docs';
import { handleStoreRequest } from '../../src/app/store';
import { memStorage } from '../helpers/mem-storage';

const call = (st: DocStorage, method: string, path: string, body?: unknown) =>
  handleStoreRequest(
    st,
    new Request(`https://store${path}`, {
      method,
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );

describe('app store', () => {
  it('accepts only known document paths', () => {
    expect(checkPath('days/2026-12-02')).toBe('days/2026-12-02');
    expect(checkPath('tasks/abc_DEF-1')).toBe('tasks/abc_DEF-1');
    expect(checkPath('config/main')).toBe('config/main');
    for (const bad of ['days/2026-12', 'tasks/', 'tasks/a/b', '../x', 'config/other', 7]) {
      expect(() => checkPath(bad)).toThrow();
    }
  });

  it('merges one level deep and deletes on null', () => {
    const out = mergeDoc(
      { body: { weight: 115.4 }, checks: { fajr: true }, analysis: { text: 'old' } },
      { body: { comment: 'ok' }, analysis: null, money: [{ amt: 5 }] },
    );
    expect(out).toEqual({
      body: { weight: 115.4, comment: 'ok' },
      checks: { fajr: true },
      money: [{ amt: 5 }],
    });
  });

  it('stores, lists, patches and deletes documents', async () => {
    const st = memStorage();
    expect(
      (
        await call(st, 'PUT', '/doc', {
          path: 'days/2026-12-02',
          data: { body: { weight: 115.4 } },
        })
      ).status,
    ).toBe(200);
    expect(
      (await call(st, 'PUT', '/doc', { path: 'tasks/t1', data: { title: 'Courses' } })).status,
    ).toBe(200);
    const patched = await (
      await call(st, 'PATCH', '/doc', {
        path: 'days/2026-12-02',
        merge: { body: { comment: 'Eau et glycogène.' } },
      })
    ).json();
    expect(patched).toMatchObject({
      ok: true,
      doc: { body: { weight: 115.4, comment: 'Eau et glycogène.' } },
    });
    const all = (await (await call(st, 'GET', '/all')).json()) as { docs: Record<string, unknown> };
    expect(Object.keys(all.docs).sort()).toEqual(['days/2026-12-02', 'tasks/t1']);
    expect((await call(st, 'DELETE', '/doc?path=tasks%2Ft1')).status).toBe(200);
    const after = (await (await call(st, 'GET', '/all')).json()) as {
      docs: Record<string, unknown>;
    };
    expect(Object.keys(after.docs)).toEqual(['days/2026-12-02']);
  });

  it('refuses bad paths, non-objects and oversized documents', async () => {
    const st = memStorage();
    expect((await call(st, 'PUT', '/doc', { path: 'secrets/x', data: {} })).status).toBe(400);
    expect((await call(st, 'PUT', '/doc', { path: 'days/2026-12-02', data: [1] })).status).toBe(
      400,
    );
    const big = { blob: 'x'.repeat(100_001) };
    const res = await call(st, 'PUT', '/doc', { path: 'days/2026-12-02', data: big });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: 'too_large' });
  });
});
