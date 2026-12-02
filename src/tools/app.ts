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
        'Reads what the owner logged in his phone app, by day (Europe/Paris dates). Each day: checks (actions ticked, by id: wake, weigh, fajr, dhuhr, asr, maghrib, isha, gym, cardio, meal1, meal2…), body {weight kg, waist cm, comment}, money [{amt €, src, note}], faith {counters and ticks}, gym {exercise: [[kg, reps], …]}, checkpoint {pushups, pullups, squat5, jump, row500}, analysis {text, by, at}. Also returns tasks (title, date, status todo/done, postponed count, deadline) and settings. Read-only.',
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
        const docs = await appStore(env).all();
        const days: Record<string, unknown> = {};
        const tasks: unknown[] = [];
        let settings: unknown = null;
        for (const [path, doc] of Object.entries(docs)) {
          if (path.startsWith('days/')) {
            const d = path.slice(5);
            if (d >= start && d <= end) days[d] = doc;
          } else if (path.startsWith('tasks/')) tasks.push(doc);
          else if (path === 'config/main') settings = doc;
        }
        const out = {
          range: { from: start, to: end },
          days,
          ...(includeTasks === false ? {} : { tasks }),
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
        "Writes into one day of the owner's app (Europe/Paris date). `analysis` replaces the evening analysis shown in the app (plain text, 8–12 lines); `weightComment` sets the short comment shown under that day's weigh-in (1–2 sentences). Other fields of the day are kept.",
      inputSchema: {
        date: DATE,
        analysis: z.string().min(1).max(4000).optional(),
        analysisBy: z.string().max(80).optional().describe('label, default "Analyse du soir"'),
        weightComment: z.string().min(1).max(600).optional(),
      },
    },
    async ({ date, analysis, analysisBy, weightComment }) => {
      try {
        if (!analysis && !weightComment) {
          return toolErrorResult(new Error('Give analysis and/or weightComment.'));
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
}
