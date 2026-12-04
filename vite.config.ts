import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app';
import { createGymEntryApi } from './src/server/gymEntryApi.ts';
import firebaseConfig from './firebase-applet-config.json';

function gymEntryPlugin() {
  const middleware = (req: any, res: any, next: () => void) => {
    if (!(req.url || '').startsWith('/api/gym-entry/')) return next();
    if (process.env.GYM_ENTRY_ENABLED !== 'true') {
      res.statusCode = 503;
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Cache-Control', 'no-store');
      return res.end(JSON.stringify({error:'Gym entry is not enabled'}));
    }
    try {
      const app = getApps().find(a => a.name === 'gym-entry') || initializeApp({credential: applicationDefault(), projectId: firebaseConfig.projectId}, 'gym-entry');
      return createGymEntryApi(app, firebaseConfig.firestoreDatabaseId)(req,res,next);
    } catch {
      res.statusCode = 503;
      res.setHeader('Content-Type','application/json');
      res.end(JSON.stringify({error:'Gym entry unavailable'}));
    }
  };
  return { name:'gym-entry-api', configureServer(server: import('vite').ViteDevServer) { server.middlewares.use(middleware); }, configurePreviewServer(server: import('vite').PreviewServer) { server.middlewares.use(middleware); } };
}
import {lifeGymApiPlugin} from './src/server/apiPlugin.ts';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), gymEntryPlugin(), lifeGymApiPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
