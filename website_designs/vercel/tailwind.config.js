/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#171717',
          'primary-hover': '#000000',
          'primary-focus': '#171717',
          'on-primary': '#ffffff',
          success: '#0070f3',
        },
        ink: '#171717',
        'ink-muted': '#4d4d4d',
        'ink-subtle': '#888888',
        'ink-tertiary': '#a1a1a1',
        canvas: '#fafafa',
        'surface-1': '#ffffff',
        'surface-2': '#fafafa',
        'surface-3': '#f5f5f5',
        'surface-4': '#171717',
        hairline: '#ebebeb',
        'hairline-strong': '#a1a1a1',
        'hairline-tertiary': '#d4d4d4',
        overlay: '#000000',
      },
      fontFamily: {
        display: ['Inter', 'system-ui', 'sans-serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      borderRadius: {
        'linear-sm': '6px',
        'linear-md': '8px',
        'linear-lg': '12px',
        'linear-xl': '16px',
      },
      spacing: {
        sidebar: '256px',
      },
    },
  },
  plugins: [],
};
