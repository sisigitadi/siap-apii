/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    './public/index.html',
    './public/app.js',
    './public/config.js'
  ],
  theme: {
    extend: {
      colors: {
        primary: '#17633F',
        'primary-container': '#153B2C',
        'on-primary': '#FFFFFF',
        'primary-fixed': '#EAF1E9',
        'on-primary-fixed-variant': '#155C39',
        ivory: '#FBFBF7',
        subtle: '#EEF3ED',
        rule: '#DFE6DF',
        ink: '#1C2922',
        'ink-soft': '#536259',
        accent: '#17633F',
        'accent-hover': '#104D30',
        'accent-tint': '#E8F1E9',
        orange: '#E6D395',
        'sky-line': '#91A99A',
        'sky-text': '#315B46',
        surface: '#FBFBF7',
        'surface-container-lowest': '#FFFFFF',
        'surface-container-low': '#F3F5F0',
        'surface-container': '#EEF3ED',
        'surface-container-high': '#DFE6DF',
        'surface-container-highest': '#D5DFD7',
        'on-surface': '#1C2922',
        'on-surface-variant': '#536259',
        secondary: '#153B2C',
        gold: '#E6D395',
        'gold-surface': '#F5EED5',
        'gold-border': '#C7A34A'
      },
      fontFamily: {
        sans: ['Jost', 'system-ui', 'sans-serif'],
        serif: ['Source Serif 4', 'Georgia', 'serif'],
        reading: ['Source Serif 4', 'Georgia', 'serif'],
        headline: ['Source Serif 4', 'Georgia', 'serif'],
        display: ['Jost', 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'monospace'],
        arabic: ['Amiri', 'serif']
      },
      boxShadow: {
        btn: '0 5px 14px rgba(21, 59, 44, 0.15)',
        float: '0 18px 48px rgba(18, 45, 31, 0.18)'
      }
    }
  },
  plugins: []
};
