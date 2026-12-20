import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        lcd: {
          bg: '#c7d3a8',
          bgDark: '#9ead7b',
          ink: '#203018',
          inkSoft: '#445a34',
        },
        shell: {
          cream: '#f3ebd8',
          mint: '#cbe2d5',
          border: '#3a342c',
          accent: '#e06d53',
        },
      },
      fontFamily: {
        pixel: ['"Noto Sans TC"', '"Microsoft JhengHei"', 'monospace'],
      },
    },
  },
  plugins: [],
};

export default config;
