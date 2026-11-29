export default {
  plugins: {
    // Tailwind CSS v4 ships its PostCSS plugin as a separate package, and that
    // plugin now handles @import inlining and vendor prefixing itself — so the
    // v3 `tailwindcss` + `autoprefixer` pair is replaced by this single entry.
    "@tailwindcss/postcss": {},
  },
};
