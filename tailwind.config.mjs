/** Tailwind build config — mirrors the theme the pages used to declare inline
 *  for the Tailwind CDN, now compiled ahead of time into public/css/tailwind.css
 *  so the site has no runtime CDN dependency. */
export default {
  darkMode: ['class', '[data-theme="dark"]'],
  content: ['public/**/*.html', 'public/js/**/*.js'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        base: 'var(--bg-base)',
        elevated: 'var(--bg-elevated)',
        muted: 'var(--text-muted)',
        primary: 'var(--text-primary)',
        accent1: 'var(--accent-1)',
        accent2: 'var(--accent-2)',
        accent3: 'var(--accent-3)',
      },
    },
  },
};
