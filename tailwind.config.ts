import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      screens: {
        // Phone "desktop view" viewport (~980px): desktop detail layout
        // starts here instead of lg (1024) so it matches the reference.
        dv: "900px",
      },
      colors: {
        brand: {
          blue: "#2952FF",
          accent: "#135DFB",
          navy: "#0B1323",
          ink: "#373737",
        },
        app: {
          bg: "var(--bg)",
          surface: "var(--surface)",
          surface2: "var(--surface-2)",
          border: "var(--border)",
          text: "var(--text)",
          muted: "var(--muted)",
          primary: "#2952FF",
          accent: "var(--accent)",
          accentText: "var(--accent-text)",
          secondaryBg: "var(--secondary-bg)",
          footer: "var(--footer-bg)",
          recommended: "#12B605",
          instant: "#1258EE",
          star: "#FE9A00",
          live: "#10BC00",
        },
      },
      backgroundImage: {
        "brand-gradient": "linear-gradient(135deg, #2952FF 0%, #135DFB 100%)",
        "calc-gradient": "linear-gradient(135deg, #125AF6 0%, #0F4DE2 55%, #0B3AC3 100%)",
        "hero-gradient": "var(--hero-gradient)",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "Segoe UI", "Roboto", "sans-serif"],
      },
      maxWidth: {
        // Desktop reference container: at 1440px viewport, 1250px box +
        // px-6 gutters = 1202px content with ~119px side padding.
        // No effect below 1250px viewport, so mobile/tablet are unchanged.
        site: "1250px",
      },
    },
  },
  plugins: [],
};
export default config;
