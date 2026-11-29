import { JetBrains_Mono, Merriweather, Roboto, Roboto_Mono } from "next/font/google";
import type { TemplateFont } from "./types";

// Inter ist bereits global als --font-inter geladen.
const roboto = Roboto({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-roboto", display: "swap" });
const merriweather = Merriweather({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-merriweather", display: "swap" });

const jetbrainsMono = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-jetbrains-mono", display: "swap" });

const robotoMono = Roboto_Mono({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-roboto-mono", display: "swap" });

export const templateFontVariables = `${roboto.variable} ${merriweather.variable} ${jetbrainsMono.variable} ${robotoMono.variable}`;

export const FONT_STACKS: Record<TemplateFont, string> = {
  Inter: "var(--font-inter), ui-sans-serif, system-ui, sans-serif",
  Roboto: "var(--font-roboto), ui-sans-serif, system-ui, sans-serif",
  Merriweather: "var(--font-merriweather), ui-serif, Georgia, serif",
  JetBrainsMono: "var(--font-jetbrains-mono), ui-monospace, SFMono-Regular, Menlo, monospace",
  RobotoMono: "var(--font-roboto-mono), ui-monospace, SFMono-Regular, Menlo, monospace",
};
