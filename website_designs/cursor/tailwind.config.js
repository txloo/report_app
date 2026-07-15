/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#f54e00',
          'primary-hover': '#d04200',
          'primary-focus': '#d04200',
          'on-primary': '#ffffff',
          success: '#1f8a65',
        },
        ink: '#26251e',
        'ink-muted': '#5a5852',
        'ink-subtle': '#807d72',
        'ink-tertiary': '#a09c92',
        canvas: '#f7f7f4',
        'surface-1': '#ffffff',
        'surface-2': '#e6e5e0',
        'surface-3': '#efeee8',
        'surface-4': '#fafaf7',
        hairline: '#e6e5e0',
        'hairline-strong': '#cfcdc4',
        'hairline-tertiary': '#efeee8',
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
