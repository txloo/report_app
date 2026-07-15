/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#150f23',
          'primary-hover': '#2a1a40',
          'primary-focus': '#422082',
          'on-primary': '#ffffff',
          success: '#27a644',
        },
        ink: '#ffffff',
        'ink-muted': '#bdb8c0',
        'ink-subtle': '#7a7290',
        'ink-tertiary': '#3f3849',
        canvas: '#1f1633',
        'surface-1': '#150f23',
        'surface-2': '#1f1633',
        'surface-3': '#362d59',
        'surface-4': '#422082',
        hairline: '#362d59',
        'hairline-strong': '#4a3d6a',
        'hairline-tertiary': '#5a4d7a',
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
        'linear-lg': '10px',
        'linear-xl': '12px',
      },
      spacing: {
        sidebar: '256px',
      },
    },
  },
  plugins: [],
};
