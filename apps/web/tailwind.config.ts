import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#1b1a22",
        violet: { 50: "#f4f1ff", 100: "#e8e1ff", 500: "#7155d9", 600: "#6045c5", 700: "#5038a8" },
        canvas: "#f7f6f3"
      },
      fontFamily: { sans: ["var(--font-geist-sans)", "Inter", "sans-serif"] },
      boxShadow: { panel: "0 1px 2px rgba(24, 22, 32, .05), 0 8px 24px rgba(24, 22, 32, .035)" }
    }
  },
  plugins: []
};

export default config;
