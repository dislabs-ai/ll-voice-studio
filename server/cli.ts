import path from 'node:path';
import { start } from './start.ts';

start(path.resolve(process.env.DATA_DIR ?? 'data'), Number(process.env.PORT ?? 8792), path.join(__dirname, 'web'))
  .then((url) => console.log(`LL-Voice Studio: ${url}`));
