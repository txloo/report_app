/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: '#3ecf8e',
          'primary-hover': '#24b47e',
          'primary-focus': '#24b47e',
          'on-primary': '#171717',
          success: '#3ecf8e',
        },
        ink: '#171717',
        'ink-muted': '#707070',
        'ink-subtle': '#9a9a9a',
        'ink-tertiary': '#b2b2b2',
        canvas: '#ffffff',
        'surface-1': '#ffffff',
        'surface-2': '#fafafa',
        'surface-3': '#efefef',
        'surface-4': '#202020',
        hairline: '#dfdfdf',
        'hairline-strong': '#c7c7c7',
        'hairline-tertiary': '#ededed',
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
