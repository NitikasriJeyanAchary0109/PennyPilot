/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./App.{js,jsx,ts,tsx}",
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        // Strict October Summary + Penny Pilot Stitch Design System
        cream: "#fbf7ee",
        background: "#fbf7ee",
        surface: "#ffffff",
        "surface-cream": "#e6ede8",
        "surface-nav": "#fdf9f0",
        card: "#ffffff",

        primary: "#144a32",
        "primary-pressed": "#0c3322",
        "primary-focus": "#144a32",
        "primary-tint": "#d8e3da",
        "primary-foreground": "#ffffff",

        sage: "#43856f",
        "sage-light": "#d8e3da",
        "sage-tint": "#e6ede8",
        "sage-dark": "#355f4d",
        "nav-inactive": "#496642",

        // Decorative coin-jar / icon accents only
        gold: "#d5ad64",
        "gold-ui": "#a88544",
        "gold-text": "#355f4d",
        "gold-strong": {
          DEFAULT: "#355f4d",
          text: "#355f4d",
          ui: "#43856f",
        },
        "gold-light": "#e6ede8",

        // Nudge mapped strictly into October Summary sage palette
        nudge: {
          peach: "#d8e3da",
          border: "#144a32",
          text: "#144a32",
          accent: "#355f4d",
        },

        // Category badges harmonized with October Summary palette
        chip: {
          food: "#e6ede8",
          "food-text": "#144a32",
          edu: "#d8e3da",
          "edu-text": "#144a32",
          transport: "#e6ede8",
          "transport-text": "#355f4d",
          more: "#ffffff",
          "more-text": "#355f4d",
          general: "#e6ede8",
          "general-text": "#144a32",
        },

        // Semantic states
        success: "#43856f",
        "success-light": "#d8e3da",
        warning: "#355f4d",
        "warning-light": "#e6ede8",
        danger: "#ba1a1a",
        "danger-light": "#ffdad6",
        badge: "#43856f",

        // Typography hierarchy (October Summary)
        text: {
          DEFAULT: "#144a32",
          primary: "#144a32",
          secondary: "#355f4d",
          placeholder: "#6b726c",
          "placeholder-cream": "#6b726c",
          inverse: "#ffffff",
        },
        textMuted: "#6b726c",
        "text-muted": "#6b726c",

        // Borders & outlines
        border: {
          DEFAULT: "#144a32",
          light: "#d8e3da",
          dark: "#144a32",
          focus: "#144a32",
        },
        outline: "#144a32",
        "outline-variant": "#d8e3da",

        // Compatibility aliases
        "ob-primary": "#144a32",
        "ob-secondary": "#355f4d",
        "ob-background": "#fbf7ee",
        "ob-error": "#ba1a1a",
        "on-surface": "#144a32",
        "on-surface-variant": "#355f4d",
        "primary-fixed": "#d8e3da",
        "primary-fixed-dim": "#d8e3da",
        "on-primary": "#ffffff",
        "on-primary-fixed": "#144a32",
        "on-primary-fixed-variant": "#144a32",
        tertiary: "#144a32",
        "tertiary-fixed": "#e6ede8",
        "tertiary-fixed-dim": "#d8e3da",
        "on-tertiary-fixed-variant": "#144a32",
      },

      fontSize: {
        "2xs": ["11px", { lineHeight: "14px" }],
        xs: ["13px", { lineHeight: "18px" }],
        sm: ["15px", { lineHeight: "20px" }],
        base: ["16px", { lineHeight: "22px" }],
        lg: ["18px", { lineHeight: "24px" }],
        xl: ["20px", { lineHeight: "26px" }],
        "2xl": ["24px", { lineHeight: "30px" }],
        "3xl": ["30px", { lineHeight: "34px" }],
        "4xl": ["34px", { lineHeight: "38px" }],
      },

      fontFamily: {
        sans: ["LondrinaSolid_400Regular", "Londrina Solid", "sans-serif"],
        londrina: ["LondrinaSolid_400Regular", "Londrina Solid", "sans-serif"],
        "londrina-light": ["LondrinaSolid_300Light", "Londrina Solid", "sans-serif"],
        "londrina-black": ["LondrinaSolid_900Black", "Londrina Solid", "sans-serif"],
        // Compatibility aliases mapped to Londrina Solid
        inter: ["LondrinaSolid_400Regular", "Londrina Solid", "sans-serif"],
        "inter-medium": ["LondrinaSolid_400Regular", "Londrina Solid", "sans-serif"],
        "inter-semibold": ["LondrinaSolid_400Regular", "Londrina Solid", "sans-serif"],
        "inter-bold": ["LondrinaSolid_400Regular", "Londrina Solid", "sans-serif"],
        "inter-extrabold": ["LondrinaSolid_900Black", "Londrina Solid", "sans-serif"],
        jakarta: ["LondrinaSolid_400Regular", "Londrina Solid", "sans-serif"],
        "jakarta-medium": ["LondrinaSolid_400Regular", "Londrina Solid", "sans-serif"],
        "jakarta-semibold": ["LondrinaSolid_400Regular", "Londrina Solid", "sans-serif"],
        "jakarta-bold": ["LondrinaSolid_400Regular", "Londrina Solid", "sans-serif"],
        worksans: ["LondrinaSolid_400Regular", "Londrina Solid", "sans-serif"],
        "worksans-medium": ["LondrinaSolid_400Regular", "Londrina Solid", "sans-serif"],
        "worksans-semibold": ["LondrinaSolid_400Regular", "Londrina Solid", "sans-serif"],
      },

      spacing: {
        "4.5": "18px",
        "stack-xs": "4px",
        "stack-sm": "8px",
        "stack-md": "12px",
        "stack-lg": "20px",
        "stack-xl": "28px",
        "margin-mobile": "12px",
        gutter: "12px",
      },

      borderRadius: {
        card: "18px",
        "card-sm": "14px",
        input: "18px",
        chip: "14px",
        pill: "18px",
      },

      boxShadow: {
        card: "0 4px 2px rgba(0, 0, 0, 0.16)",
        "card-elevated": "0 4px 2px rgba(0, 0, 0, 0.20)",
        button: "0 4px 2px rgba(0, 0, 0, 0.25)",
        nudge: "0 4px 2px rgba(0, 0, 0, 0.16)",
      },
    },
  },
  plugins: [],
};
