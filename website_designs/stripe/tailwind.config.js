/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#533afd',
          'primary-hover': '#4434d4',
          'primary-focus': '#2e2b8c',
          'on-primary': '#ffffff',
          success: '#27a644',
        },
        ink: '#0d253d',
        'ink-muted': '#273951',
        'ink-subtle': '#61718a',
        'ink-tertiary': '#8a8f98',
        canvas: '#ffffff',
        'surface-1': '#f6f9fc',
        'surface-2': '#ffffff',
        'surface-3': '#1c1e54',
        'surface-4': '#e3e8ee',
        hairline: '#e3e8ee',
        'hairline-strong': '#a8c3de',
        'hairline-tertiary': '#c8d4e4',
        overlay: 'rgba(0,0,0,0.4)',
      },
      fontFamily: {
        display: ['Inter', 'system-ui', 'sans-serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      borderRadius: {
        'linear-xs': '4px',
        'linear-sm': '6px',
        'linear-md': '8px',
        'linear-lg': '12px',
        'linear-xl': '16px',
        'linear-pill': '9999px',
      },
      spacing: {
        sidebar: '256px',
      },
    },
  },
  plugins: [],
};
