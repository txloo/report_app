/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#000000',
          'primary-hover': '#3f3f46',
          'primary-focus': '#3f3f46',
          'on-primary': '#ffffff',
          success: '#1f8a65',
        },
        ink: '#000000',
        'ink-muted': '#71717a',
        'ink-subtle': '#52525b',
        'ink-tertiary': '#a1a1aa',
        canvas: '#fbfbf5',
        'surface-1': '#ffffff',
        'surface-2': '#fbfbf5',
        'surface-3': '#f5f5f0',
        'surface-4': '#e4e4e7',
        hairline: '#e4e4e7',
        'hairline-strong': '#d4d4d8',
        'hairline-tertiary': '#f0f0eb',
        overlay: '#000000',
      },
      fontFamily: {
        display: ['Inter', 'system-ui', 'sans-serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      borderRadius: {
        'linear-sm': '5px',
        'linear-md': '8px',
        'linear-lg': '12px',
        'linear-xl': '20px',
      },
      spacing: {
        sidebar: '256px',
      },
    },
  },
  plugins: [],
};
