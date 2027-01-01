/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        serif: ['Newsreader', 'Georgia', 'Cambria', 'serif'],
        sans: ['DM Sans', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['IBM Plex Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        canvas: '#F4F1EA',
        'canvas-deep': '#EBE6DB',
        surface: '#FDFBF7',
        'surface-muted': '#F0ECE3',
        rule: '#D5CEC0',
        'rule-strong': '#B8B09E',
        ink: '#10201F',
        'ink-soft': '#2D413F',
        muted: '#576765',
        accent: {
          DEFAULT: '#196A5E',
          dark: '#104940',
          light: '#D9ECE8',
          soft: '#ECF5F3',
        },
        brass: {
          DEFAULT: '#A6781E',
          dark: '#7C5710',
          light: '#EFE4CA',
          soft: '#FBF5E8',
        },
        signal: {
          win: '#146249',
          'win-bg': '#E8F3EE',
          warn: '#9A630F',
          'warn-bg': '#FAF1DF',
          loss: '#9E2A2B',
          'loss-bg': '#F9EBEB',
        },
      },
    },
  },
  plugins: [],
};
