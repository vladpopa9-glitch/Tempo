/** @type {import('tailwindcss').Config} */
export default {
  // relative:true resolves globs against this file, not the CWD — the dev
  // server may be launched from a parent directory.
  content: {
    relative: true,
    files: ['./index.html', './src/**/*.{ts,tsx}'],
  },
  theme: {
    extend: {
      colors: {
        surface: '#0B0D10',
        raised: '#13161B',
        card: '#171B21',
        edge: '#242A33',
        signal: '#F5A623',
        'signal-dim': '#8A5F16',
        danger: '#E5484D',
        ink: '#E8EAED',
        'ink-muted': '#9BA1A8',
        'ink-faint': '#5C636B',
      },
      fontFamily: {
        display: ['"Barlow Condensed"', 'system-ui', 'sans-serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
      },
      minHeight: { touch: '48px' },
      minWidth: { touch: '48px' },
    },
  },
  plugins: [],
};
