import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import ts from 'typescript';

function chatPushWorker(): Plugin {
  const file = new URL('./workers/chat-push.ts', import.meta.url);
  const fileName = 'chat-push.js';
  const compile = () => ts.transpileModule(readFileSync(file, 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None },
  }).outputText;
  return {
    name: 'flashreel-chat-push',
    configureServer(server) {
      server.middlewares.use('/' + fileName, (_req, res) => {
        res.setHeader('Content-Type', 'text/javascript');
        res.setHeader('Cache-Control', 'no-cache');
        res.end(compile());
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName, source: compile() });
    },
  };
}

export default defineConfig({
  plugins: [react(), chatPushWorker()],
  server: {
    allowedHosts: ['flashreel-fe.shares.zrok.io']
  }
});
