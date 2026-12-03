// Claude's access to the owner's phone app data (the documents the app saves
// in the AppStore Durable Object): read days/tasks/settings, and write back the
// evening analysis or a comment on the morning weigh-in.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { appStore } from '../app/store';
import type { Env } from '../env';
import { toolErrorResult } from '../lib/errors';
import { addDaysIso } from '../providers/google/civil';
import { parisToday } from './read/dashboard';

const DATE = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD');

/** Writes Claude's analysis under a run, or the answer to a question. */
async function annotate(
  env: Env,
  kind: 'run' | 'question',
  id: string,
  text: string,
): Promise<void> {
  const at = new Date().toISOString();
  const merge =
    kind === 'run'
      ? { analysis: { text, at, by: 'Claude' } }
      : { answer: text, answeredAt: at, by: 'Claude' };
  await appStore(env).patch(`${kind === 'run' ? 'runs' : 'questions'}/${id}`, merge);
}
const TARGET = /^(run|question):([A-Za-z0-9_-]{1,64})$/;

const parisStamp = () =>
  new Intl.DateTimeFormat('fr-FR', {
    timeZone: 'Europe/Paris',
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date());

export function registerAppTools(server: McpServer, env: Env): void {
  server.registerTool(
    'app_read',
    {
      title: "Read the owner's app data",
      description:
        'Reads what the owner logged in his phone app, by day (Europe/Paris dates). Each day: checks (actions ticked, by id: wake, weigh, fajr, dhuhr, asr, maghrib, isha, gym, cardio (evening session or test), meal1, meal2…), body {weight kg, waist cm, comment}, money [{amt €, src, note}], faith {counters and ticks}, gym {exercise: [[kg, reps], …]}, tests {cooper m in 12 min, pushups max, plank s max}, plan (what the app planned that day, saved when he opened it: gym session, gymCarriedFrom and gymMissed for sessions carried over, evening session, eveningCarriedFrom, test, moneyGoal and moneyDebt in €, prayersToMakeUp, fastHours, fastDay, vma km/h, nextTest), checkpoint {pushups, pullups, squat5, jump, row500}, analysis {text, by, at}. Also returns tasks (title, date, status todo/done, postponed count, deadline), runs recorded with the phone GPS in that range (distance m, moving s, splits, pace, elevation, analysis; without GPS points), questions to the coach (q, answer when answered), faith-path progress and settings. Read-only.',
      inputSchema: {
        from: DATE.optional().describe('first day, default 6 days before `to`'),
        to: DATE.optional().describe('last day, default today (Europe/Paris)'),
        includeTasks: z.boolean().optional().describe('default true'),
      },
    },
    async ({ from, to, includeTasks }) => {
      try {
        const end = to ?? parisToday();
        const start = from ?? addDaysIso(end, -6);
        const docs = await appStore(env).all(true);
        const days: Record<string, unknown> = {};
        const tasks: unknown[] = [];
        const runs: unknown[] = [];
        const questions: unknown[] = [];
        const progress: Record<string, unknown> = {};
        let settings: unknown = null;
        for (const [path, doc] of Object.entries(docs)) {
          if (path.startsWith('days/')) {
            const d = path.slice(5);
            if (d >= start && d <= end) days[d] = doc;
          } else if (path.startsWith('tasks/')) tasks.push(doc);
          else if (path.startsWith('runs/')) {
            const r = (doc ?? {}) as Record<string, unknown>;
            const d = String(r.start ?? '').slice(0, 10);
            if (!d || (d >= start && d <= end)) runs.push({ path, ...r });
          } else if (path.startsWith('questions/')) questions.push({ path, ...(doc as object) });
          else if (path.startsWith('progress/')) progress[path.slice(9)] = doc;
          else if (path === 'config/main') settings = doc;
        }
        const out = {
          range: { from: start, to: end },
          days,
          ...(includeTasks === false ? {} : { tasks }),
          runs,
          questions,
          progress,
          settings,
        };
        return { content: [{ type: 'text' as const, text: JSON.stringify(out) }] };
      } catch (err) {
        return toolErrorResult(err);
      }
    },
  );

  server.registerTool(
    'app_write_day',
    {
      title: "Write Claude's analysis or weigh-in comment into the app",
      description:
        "Writes into one day of the owner's app (Europe/Paris date). `analysis` replaces the evening report shown at the top of the app (plain text: a line starting with '## ' opens a section, the first section is the verdict shown large; a line starting with '- ' is a bullet); `weightComment` sets the short comment shown under that day's weigh-in (1–2 sentences). Other fields of the day are kept. With analysisBy set to `run:<id>` or `question:<id>` (ids from app_read), `analysis` is instead written under that run or as the answer to that question.",
      inputSchema: {
        date: DATE,
        analysis: z.string().min(1).max(9000).optional(),
        analysisBy: z.string().max(80).optional().describe('label, default "Analyse du soir"'),
        weightComment: z.string().min(1).max(600).optional(),
      },
    },
    async ({ date, analysis, analysisBy, weightComment }) => {
      try {
        if (!analysis && !weightComment) {
          return toolErrorResult(new Error('Give analysis and/or weightComment.'));
        }
        const target = TARGET.exec(analysisBy ?? '');
        if (target && analysis) {
          const kind = target[1] as 'run' | 'question';
          const id = target[2] as string;
          await annotate(env, kind, id, analysis);
          return {
            content: [{ type: 'text' as const, text: JSON.stringify({ ok: true, kind, id }) }],
          };
        }
        const merge: Record<string, unknown> = { date };
        if (analysis)
          merge.analysis = {
            text: analysis,
            by: analysisBy ?? 'Analyse du soir',
            at: parisStamp(),
          };
        if (weightComment)
          merge.body = { comment: weightComment, commentAt: new Date().toISOString() };
        const doc = await appStore(env).patch(`days/${date}`, merge);
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({
                ok: true,
                date,
                wrote: Object.keys(merge).filter((k) => k !== 'date'),
                body: doc.body ?? null,
              }),
            },
          ],
        };
      } catch (err) {
        return toolErrorResult(err);
      }
    },
  );

  server.registerTool(
    'app_annotate',
    {
      title: 'Write an analysis of a run, or answer a question, in the app',
      description:
        "kind 'run': writes Claude's analysis under one run (id from app_read runs, e.g. the part after runs/, or fit-<exerciseId> for a run recorded by the Fitbit). kind 'question': writes the answer to one question the owner asked the coach (id from app_read questions). Plain text in French; the app shows it as written by the AI.",
      inputSchema: {
        kind: z.enum(['run', 'question']),
        id: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),
        text: z.string().min(1).max(4000),
      },
    },
    async ({ kind, id, text }) => {
      try {
        await annotate(env, kind, id, text);
        return {
          content: [{ type: 'text' as const, text: JSON.stringify({ ok: true, kind, id }) }],
        };
      } catch (err) {
        return toolErrorResult(err);
      }
    },
  );
}
