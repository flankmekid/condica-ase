import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "var(--bg)",
        surface: "var(--surface)",
        "surface-hover": "var(--surface-hover)",
        border: "var(--border)",
        text: "var(--text)",
        "text-secondary": "var(--text-secondary)",
        "text-muted": "var(--text-muted)",
        accent: "var(--accent)",
        "accent-ink": "var(--accent-ink)",
        "accent-soft": "var(--accent-soft)",
        "status-safe": "var(--status-safe)",
        "status-track": "var(--status-track)",
        "status-warn": "var(--status-warn)",
        "status-danger": "var(--status-danger)",
        "status-safe-ink": "var(--status-safe-ink)",
        "status-track-ink": "var(--status-track-ink)",
        "status-warn-ink": "var(--status-warn-ink)",
        "status-danger-ink": "var(--status-danger-ink)",
        exam: "var(--exam)",
        "exam-border": "var(--exam-border)",
        "exam-soft": "var(--exam-soft)",
        "exam-ink": "var(--exam-ink)"
      },
      fontFamily: {
        sans: ["var(--font-sans)", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"],
        display: ["var(--font-display)", "sans-serif"]
      },
      borderRadius: {
        DEFAULT: "6px",
        lg: "8px",
        xl: "10px"
      },
      boxShadow: {
        none: "none"
      }
    }
  },
  plugins: []
};

export default config;
