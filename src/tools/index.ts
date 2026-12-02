import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { Env } from '../env';
import type { HealthProvider } from '../providers/types';
import { registerAppTools } from './app';
import { registerActivityReadTools } from './read/activity';
import { registerBodyReadTools } from './read/body';
import { registerDashboardTool } from './read/dashboard';
import { registerDevicesTool } from './read/devices';
import { registerHeartReadTools } from './read/heart';
import { registerMetricsReadTools } from './read/metrics';
import { registerNutritionReadTools } from './read/nutrition';
import { registerProfileTool } from './read/profile';
import { registerRawReadTools } from './read/raw';
import { registerSleepReadTools } from './read/sleep';

export function registerAllTools(server: McpServer, provider: HealthProvider, env: Env): void {
  // ---- Read ----
  registerProfileTool(server, provider, env);
  registerDevicesTool(server, provider, env);
  registerActivityReadTools(server, provider, env);
  registerHeartReadTools(server, provider, env);
  registerSleepReadTools(server, provider, env);
  registerBodyReadTools(server, provider, env);
  registerNutritionReadTools(server, provider, env);
  registerMetricsReadTools(server, provider, env);

  // ---- Generic read access to the whole Google Health API ----
  registerRawReadTools(server, env);
  registerDashboardTool(server, env);

  // ---- The owner's phone app data (read, plus Claude's analysis/comments) ----
  registerAppTools(server, env);

  // Write / delete tools (src/tools/write/*) are intentionally NOT registered:
  // this deployment only requests read-only Google Health scopes, so they
  // would always fail, and a read-only surface is safer for health data.
}
