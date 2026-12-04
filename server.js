import('tsx/esm').then(() => import('./src/server/production.ts')).catch((error) => {
  console.error('LIFE GYM startup failed:', error);
  process.exitCode = 1;
});
