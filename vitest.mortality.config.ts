import { defineConfig } from 'vitest/config';

// Diagnostic branch only. Do not edit the normal unit or fast gates.
export default defineConfig({ test: { include: ['tools/m16-decision-cycles.test.ts'], maxWorkers: 1 } });
