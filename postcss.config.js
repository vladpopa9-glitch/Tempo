import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Resolve the Tailwind config next to this file — the dev server may be
// launched from a parent directory, and Tailwind defaults to CWD lookup.
const dir = path.dirname(fileURLToPath(import.meta.url));

export default {
  plugins: {
    tailwindcss: { config: path.join(dir, 'tailwind.config.js') },
    autoprefixer: {},
  },
};
