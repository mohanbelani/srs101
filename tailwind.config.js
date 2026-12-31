/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        canvas: '#F6F7F4',
        surface: '#FFFFFF',
        ink: '#0F172A',
        muted: '#475569',
        accent: {
          DEFAULT: '#0F766E',
          dark: '#115E59',
          light: '#CCFBF1',
          soft: '#F0FDFA',
        },
        signal: {
          win: '#047857',
          'win-bg': '#ECFDF5',
          warn: '#B45309',
          'warn-bg': '#FFFBEB',
          loss: '#BE123C',
          'loss-bg': '#FFF1F2',
        },
      },
    },
  },
  plugins: [],
};
