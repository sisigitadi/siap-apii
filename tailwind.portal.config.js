/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    './portal/index.html',
    './portal/app.js',
    './portal/auth.js',
    './portal/config.js',
    './portal/state.js',
    './portal/repo.js',
    './portal/adapters.js',
    './portal/lib/*.js',
    './portal/modules/*.js',
    './portal/workspaces/*.js'
  ],
  theme: {
    extend: {
      colors: {
        primary: '#9A3412',
        'primary-container': '#7C2D12',
        'on-primary': '#FAF6EC',
        'primary-fixed': '#F8EAE2',
        'on-primary-fixed-variant': '#9A3412',
        kraft: '#C49A6C',
        'kraft-deep': '#A67C52',
        paper: '#FAF6EC',
        subtle: '#F2ECDC',
        rule: '#DCD5C2',
        ink: '#1B1712',
        'ink-soft': '#4A4238',
        'ink-kraft': '#241A0E',
        'ink-kraft-soft': '#3A2A18',
        accent: '#9A3412',
        'accent-hover': '#7C2D12',
        'accent-tint': '#F8EAE2',
        orange: '#E4572E',
        'sky-line': '#6FA8C9',
        'sky-text': '#1D5C85',
        surface: '#FAF6EC',
        'surface-container-lowest': '#FAF6EC',
        'surface-container-low': '#F2ECDC',
        'surface-container': '#F2ECDC',
        'surface-container-high': '#DCD5C2',
        'surface-container-highest': '#C49A6C',
        'on-surface': '#1B1712',
        'on-surface-variant': '#4A4238',
        secondary: '#4A4238',
        tertiary: '#9A3412',
        error: '#9A2121',
        'error-container': '#FCEAEA',
        'on-error-container': '#9A2121'
      },
      fontFamily: {
        sans: ['Jost', 'system-ui', 'sans-serif'],
        serif: ['Source Serif 4', 'Georgia', 'serif'],
        reading: ['Source Serif 4', 'Georgia', 'serif'],
        display: ['Jost', 'system-ui', 'sans-serif'],
        mono: ['IBM Plex Mono', 'ui-monospace', 'monospace'],
        hand: ['Caveat', 'cursive'],
        arabic: ['Amiri', 'serif']
      },
      boxShadow: {
        btn: '2px 2px 0 rgba(27, 23, 18, 0.14)',
        float: '4px 4px 0 rgba(27, 23, 18, 0.2)'
      }
    }
  },
  plugins: []
};
