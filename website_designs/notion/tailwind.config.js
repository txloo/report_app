/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#5645d4',
          'primary-hover': '#4534b3',
          'primary-focus': '#3a2a99',
          'on-primary': '#ffffff',
          success: '#1aae39',
        },
        ink: '#1a1a1a',
        'ink-muted': '#5d5b54',
        'ink-subtle': '#787671',
        'ink-tertiary': '#bbb8b1',
        canvas: '#ffffff',
        'surface-1': '#f6f5f4',
        'surface-2': '#fafaf9',
        'surface-3': '#ede9e4',
        'surface-4': '#f0eeec',
        hairline: '#e5e3df',
        'hairline-strong': '#c8c4be',
        'hairline-tertiary': '#ede9e4',
        overlay: '#000000',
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
        'linear-xxl': '20px',
        'linear-xxxl': '24px',
      },
      spacing: {
        sidebar: '256px',
      },
    },
  },
  plugins: [],
};
