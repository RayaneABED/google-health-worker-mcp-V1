import { StreamableHTTPTransport } from '@hono/mcp';
import { Hono } from 'hono';
import { registerAppRoutes } from './app/routes';
import { guardMiddleware } from './auth/guard';
import { registerOAuthRoutes } from './auth/oauth-routes';
import type { Env } from './env';
import { buildServer } from './server';

const app = new Hono<{ Bindings: Env }>();

app.get('/', (c) => c.text('fitbit-googlehealth-mcp — see /health and POST /mcp/:secret'));

app.get('/health', (c) =>
  c.json({
    status: 'ok',
    service: 'fitbit-googlehealth-mcp',
    mcpProtocolVersion: '2025-06-18',
  }),
);

registerOAuthRoutes(app);
registerAppRoutes(app);

app.post('/mcp/:secret', guardMiddleware(), async (c) => {
  const server = buildServer(c.env);
  const transport = new StreamableHTTPTransport();
  await server.connect(transport);
  const response = await transport.handleRequest(c);
  return response ?? c.text('', 200);
});

export { AppStore } from './app/store';
export default app;
