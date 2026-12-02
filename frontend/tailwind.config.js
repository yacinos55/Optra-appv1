/** @type {import('tailwindcss').Config} */
//
// One theme for the whole app. It is the UNION of:
//   * optra-optimize's tokens  (base-950…100, amber, teal, rust, fonts, shadow-panel, grid-fade)
//   * optra-analytics' tokens  (base / base-surface / base-raised / base-border, ink, brand, series, danger, success)
//   * shadcn/ui's semantic tokens (background, foreground, primary, …) wired to CSS variables in src/index.css
//
// Where the two modules disagreed, the shell picks one:
//   - amber.DEFAULT  -> optimize's #E3A42B (analytics' #D98C3D was a near-identical orange)
//   - amber.soft     -> optimize's SOLID #F0C878 (used as text/hover). Analytics used `amber-soft` as a
//                       translucent badge background, so that value now lives in `amber-tint`
//                       (the single class in analytics/components/ui/Badge.jsx was updated to match).
//   - fonts          -> Inter / Space Grotesk / JetBrains Mono everywhere (analytics' IBM Plex dropped)
//   - corner radii   -> sm/md/lg = 4/6/8px (analytics' values), driven by --radius like shadcn.
export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ["'Space Grotesk'", "system-ui", "sans-serif"],
        sans: ["'Inter'", "system-ui", "sans-serif"],
        mono: ["'JetBrains Mono'", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        // ---- shadcn/ui semantic tokens (values are in src/index.css) ----
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: { DEFAULT: "hsl(var(--primary))", foreground: "hsl(var(--primary-foreground))" },
        secondary: { DEFAULT: "hsl(var(--secondary))", foreground: "hsl(var(--secondary-foreground))" },
        destructive: { DEFAULT: "hsl(var(--destructive))", foreground: "hsl(var(--destructive-foreground))" },
        muted: { DEFAULT: "hsl(var(--muted))", foreground: "hsl(var(--muted-foreground))" },
        accent: { DEFAULT: "hsl(var(--accent))", foreground: "hsl(var(--accent-foreground))" },
        popover: { DEFAULT: "hsl(var(--popover))", foreground: "hsl(var(--popover-foreground))" },
        card: { DEFAULT: "hsl(var(--card))", foreground: "hsl(var(--card-foreground))" },

        // ---- OPTRA palette: optimize's scale + analytics' named surfaces, merged under `base` ----
        base: {
          // optimize (numeric scale)
          950: "#0D1114",
          900: "#12171B",
          850: "#171D22",
          800: "#1D242A",
          700: "#2A333B",
          600: "#3B4750",
          500: "#5A6871",
          400: "#8A97A0",
          300: "#B6C0C7",
          100: "#E8EDF0",
          // analytics (named surfaces)
          DEFAULT: "#0E1317",
          surface: "#161C22",
          raised: "#1B2229",
          border: "#2B343C",
        },
        amber: {
          DEFAULT: "#E3A42B",
          soft: "#F0C878",
          deep: "#B87F18",
          tint: "rgba(217, 140, 61, 0.14)", // was analytics' `amber-soft`
        },
        teal: { DEFAULT: "#3FA7A1", soft: "#7FD4CC" },
        rust: { DEFAULT: "#C2542F" },

        // analytics-only tokens
        ink: { DEFAULT: "#E6EBEF", muted: "#8995A1", faint: "#5C6670" },
        brand: { DEFAULT: "#2FA9A0", dim: "#1F6F6A", soft: "rgba(47, 169, 160, 0.12)" },
        series: { blue: "#5B8DEF", violet: "#8B7FD1" },
        danger: { DEFAULT: "#E0615B", soft: "rgba(224, 97, 91, 0.14)" },
        success: { DEFAULT: "#4FAE7E", soft: "rgba(79, 174, 126, 0.14)" },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      boxShadow: {
        panel: "0 1px 0 0 rgba(255,255,255,0.03) inset, 0 8px 24px -12px rgba(0,0,0,0.6)",
      },
      backgroundImage: {
        "grid-fade": "linear-gradient(to bottom, rgba(227,164,43,0.06), transparent 60%)",
      },
    },
  },
  plugins: [],
};
