// SyncKin design tokens — chartreuse-balanced, calm, accessible.
export const Colors = {
  bg: "#FFFFFF",
  bgSoft: "#F9FAF6",
  bgTint: "#F0F2EA",
  primary: "#7A9E00",
  primaryLight: "#E8F0D1",
  primarySoft: "#F2F6E3",
  accent: "#8B2222",
  accentLight: "#F2D5D5",
  text: "#1A1C18",
  textMuted: "#5C6351",
  textSubtle: "#8F9683",
  inverse: "#FFFFFF",
  border: "#E2E6D9",
  divider: "#EEF0E6",
  error: "#8B2222",
};

export const Spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 };

export const Radius = { sm: 8, md: 12, lg: 16, pill: 9999 };

export const Type = {
  h1: { fontFamily: "Montserrat_700Bold", fontSize: 32, lineHeight: 40 },
  h2: { fontFamily: "Montserrat_700Bold", fontSize: 24, lineHeight: 32 },
  h3: { fontFamily: "Montserrat_600SemiBold", fontSize: 20, lineHeight: 28 },
  bodyLarge: { fontFamily: "Montserrat_400Regular", fontSize: 18, lineHeight: 28 },
  body: { fontFamily: "Montserrat_400Regular", fontSize: 16, lineHeight: 24 },
  bodyMedium: { fontFamily: "Montserrat_500Medium", fontSize: 16, lineHeight: 24 },
  bodySemi: { fontFamily: "Montserrat_600SemiBold", fontSize: 16, lineHeight: 24 },
  caption: { fontFamily: "Montserrat_400Regular", fontSize: 14, lineHeight: 20 },
  captionMed: { fontFamily: "Montserrat_500Medium", fontSize: 14, lineHeight: 20 },
  label: { fontFamily: "Montserrat_600SemiBold", fontSize: 12, lineHeight: 16, letterSpacing: 0.5 },
} as const;
