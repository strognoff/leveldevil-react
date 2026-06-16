/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        pixel: ['"Press Start 2P"', 'monospace'],
      },
      colors: {
        devil: {
          50: '#fff1f1',
          100: '#ffdfdf',
          500: '#ef4444',
          700: '#b91c1c',
          900: '#1a0a0a',
        },
      },
    },
  },
  plugins: [],
};
