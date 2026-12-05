/**
 * Name der App an einer Stelle. Im Logo steht „quittiert.“ mit Punkt in der Akzentfarbe (hell Schwarz, dunkel Limette); im Fließtext, in Titeln und Metadaten
 * „quittiert“ ohne Punkt, damit Satzzeichen nicht doppelt stehen. Technische Namen (Paket, Repo, Docker-Image) bleiben.
 */
export const APP_NAME = "quittiert";
/**
 * Version der App-Symbole. Browser halten Favicons hartnäckig im eigenen Speicher; ändert sich das Logo, zählt diese
 * Zahl hoch, damit die Adressen neu sind und frisch geladen werden (zuletzt: Wechsel auf Limette).
 */
export const ICON_VERSION = 2;
export const APP_TAGLINE = "Buchhaltung, die stimmt.";
/**
 * Wo der Quellcode liegt (AGPL-3.0 § 13: wer die App für andere betreibt, nennt ihnen den Quellcode). Wer eine
 * veränderte Fassung betreibt, setzt NEXT_PUBLIC_SOURCE_URL auf das eigene Repository.
 */
export const SOURCE_URL = process.env.NEXT_PUBLIC_SOURCE_URL || "https://github.com/dirkschmid/quittiert";
export const LICENSE_NAME = "AGPL-3.0";
export const APP_DESCRIPTION = "Angebote, Rechnungen, Belege und Umsatzsteuer für Selbstständige. Nach den GoBD gebaut, mit XRechnung, selbst gehostet.";
