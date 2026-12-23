// Bundles js/ and three.js into app.js. Run: npm run build
import { build } from 'esbuild';
await build({ entryPoints: ['js/app.js'], bundle: true, minify: true, format: 'esm', target: 'es2021', outfile: 'app.js', legalComments: 'eof', nodePaths: (process.env.NODE_PATH || '').split(':').filter(Boolean) });
