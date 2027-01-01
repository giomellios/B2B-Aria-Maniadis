import { Geologica } from "next/font/google";

// One family for display and text; it includes Greek glyphs.
export const bodyFont = Geologica({
  variable: "--font-body",
  subsets: ["latin", "greek"],
});
