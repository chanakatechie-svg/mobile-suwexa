/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./App.tsx", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      // Inter, as in the Figma design ("Suwexa · Patient App"). One family per
      // weight: on Android a fontWeight on a custom font is ignored, so the
      // weight has to be chosen by family name.
      fontFamily: {
        inter: ["Inter_400Regular"],
        "inter-medium": ["Inter_500Medium"],
        "inter-semibold": ["Inter_600SemiBold"],
        "inter-bold": ["Inter_700Bold"],
      },
      colors: {
        // Design tokens. Background/border nudged toward the web system's
        // warm neutral (wild-sand) so screens sit on the same base as the
        // dashboard rather than a cooler slate.
        canvas: "#f6f8fa", // color/background (= wild-sand-50)
        surface: "#ffffff", // color/surface
        // A translucent card fill for glass surfaces, matching the web
        // glass-card (rgb 255 255 255 / 0.72).
        glass: "rgba(255,255,255,0.72)",
        line: "#e2e8f0", // color/border
        ink: {
          DEFAULT: "#0f172a", // color/text
          muted: "#64748b", // color/text-muted
          subtle: "#94a3b8", // color/text-subtle
        },
        // Brand = the web system's teal (#198079), so the app reads as one
        // product with the dashboard, not a separate bright-green app.
        brand: "#198079", // color/brand — matches main-green-500 below
        primary: {
          DEFAULT: "#198079", // color/primary (= main-green-500, the system teal)
          soft: "#e7fbfa", // color/primary-soft (= main-green-50)
          line: "#8febe7", // color/primary-border (= main-green-200)
        },
        warning: {
          DEFAULT: "#b45309", // color/warning
          soft: "#fff8eb", // color/warning-soft
          line: "#fbe0a9", // color/warning-border
        },
        danger: {
          DEFAULT: "#dc2626", // color/error
          soft: "#fef2f2", // color/error-soft
        },
        // Brand ramp. On web these are CSS variables (runtime per-clinic
        // theming); V1 mobile has no theming, so they're resolved to the
        // shipped literals from frontend-suwexa/src/styles/global.css — the
        // teal "video" palette, so the app's green matches the dashboard
        // exactly. (Previously a different bright green that looked off-brand.)
        "main-green": {
          50: "#e7fbfa",
          100: "#c4f4f2",
          200: "#8febe7",
          300: "#57dfd9",
          400: "#1eb8b2",
          500: "#198079",
          600: "#15736e",
          700: "#0f625f",
          800: "#0a4f4c",
          900: "#053d3a",
          950: "#022925",
        },
        "wild-sand": {
          50: "#F6F8FA",
          100: "#eaecef",
          200: "#d9dde2",
          300: "#c1c8cf",
          400: "#a2acb8",
          500: "#8c95a5",
          600: "#7a8396",
          700: "#6e7487",
          800: "#5c6171",
          900: "#4d505b",
          950: "#31333a",
        },
        "athens-gray": {
          50: "#f5f7f9",
          100: "#eceff3",
          200: "#d7dde6",
          300: "#bbc6d5",
          400: "#9baabf",
          500: "#8295af",
          600: "#7085a0",
          700: "#647791",
          800: "#556478",
          900: "#475261",
          950: "#2e343d",
        },
      },
    },
  },
  plugins: [],
};
