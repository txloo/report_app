/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#5e6ad2',
          'primary-hover': '#828fff',
          'primary-focus': '#5e69d1',
          'on-primary': '#ffffff',
          success: '#27a644',
        },
        ink: '#f7f8f8',
        'ink-muted': '#d0d6e0',
        'ink-subtle': '#8a8f98',
        'ink-tertiary': '#62666d',
        canvas: '#010102',
        'surface-1': '#0f1011',
        'surface-2': '#141516',
        'surface-3': '#18191a',
        'surface-4': '#191a1b',
        hairline: '#23252a',
        'hairline-strong': '#34343a',
        'hairline-tertiary': '#3e3e44',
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
