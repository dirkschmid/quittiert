/**
 * Offene Änderungen im Formular der Einstellungen. Das Formular hinterlegt, wie es sie verwirft; das Bereichsmenü fragt
 * damit beim Wechsel nach. Wirklich verwerfen ist nötig, weil Next.js verlassene Seiten samt Eingaben im Speicher hält.
 */
let discard: (() => void) | null = null;
export const setDiscard = (fn: (() => void) | null) => {
  discard = fn;
};
export const hasUnsaved = () => discard !== null;
export const discardUnsaved = () => {
  discard?.();
  discard = null;
};
