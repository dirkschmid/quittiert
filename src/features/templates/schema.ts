import { z } from "zod";
import { isHexColor } from "@/lib/validation";

/** Max. Logo-Größe als Data-URL (~500 KB Datei → ~680 KB Base64). */
export const MAX_LOGO_BYTES = 500 * 1024;

const text = (max: number) =>
  z
    .string()
    .max(max, `Maximal ${max} Zeichen`)
    .nullable()
    .transform((v) => (v?.trim() ? v : null));

const hex = z.string().refine(isHexColor, "Farbe als Hex-Wert, z. B. #0F172A").transform((v) => v.toUpperCase());

export const templateSchema = z.object({
  name: z.string().trim().min(1, "Name ist erforderlich").max(80),
  // Frisch hochgeladen als Data-URL, sonst die URL der gespeicherten Datei. Inhalt prüft persistLogo().
  logoUrl: z
    .string()
    .regex(/^(data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+|\/api\/files\/logos\/[a-f0-9]{32}\.(png|jpg))$/, "Ungültiges Bildformat")
    .max(Math.ceil(MAX_LOGO_BYTES * 1.37) + 64, "Logo ist zu groß (max. 500 KB)")
    .nullable(),
  logoPosition: z.enum(["LEFT", "CENTER", "RIGHT"]),
  logoWidth: z.number().int().min(15).max(90),
  primaryColor: hex,
  secondaryColor: hex,
  fontFamily: z.enum(["Inter", "Roboto", "Merriweather", "JetBrainsMono", "RobotoMono"]),
  tableDensity: z.enum(["COMFORTABLE", "COMPACT"]),

  showSenderLine: z.boolean(),
  infoBlockPosition: z.enum(["RIGHT", "BELOW"]),
  infoShowCustomerNumber: z.boolean(),
  infoShowServiceDate: z.boolean(),
  infoShowDueDate: z.boolean(),
  infoShowContact: z.boolean(),
  showFoldMarks: z.boolean(),

  showPositionNumber: z.boolean(),
  showArticleNumber: z.boolean(),
  showUnit: z.boolean(),
  showUnitPrice: z.boolean(),
  showDiscount: z.boolean(),
  showTaxRate: z.boolean(),
  showItemDescription: z.boolean(),

  quoteIntroText: text(1000),
  quoteClosingText: text(1000),
  invoiceIntroText: text(1000),
  invoiceClosingText: text(1000),
  quoteIntroTextEn: text(1000),
  quoteClosingTextEn: text(1000),
  invoiceIntroTextEn: text(1000),
  invoiceClosingTextEn: text(1000),

  footerAutoFill: z.boolean(),
  footerStyle: z.enum(["COLUMNS", "EDITORIAL"]),
  layout: z.enum(["CLASSIC", "HORIZON", "COLOR_HEADER", "ACCENT_BANNER"]),
  showGiroCode: z.boolean(),
  footerColumnCount: z.union([z.literal(3), z.literal(4)]),
  footerColumn1: text(400),
  footerColumn2: text(400),
  footerColumn3: text(400),
  footerColumn4: text(400),
});
