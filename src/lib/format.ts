const eur = new Intl.NumberFormat("de-DE", {
  style: "currency",
  currency: "EUR",
});

const eurAxis = new Intl.NumberFormat("de-DE", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});

const dateFmt = new Intl.DateTimeFormat("de-DE", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "Europe/Berlin",
});

const pct = new Intl.NumberFormat("de-DE", {
  style: "percent",
  maximumFractionDigits: 1,
  signDisplay: "exceptZero",
});

export const formatCurrency = (value: number) => eur.format(value);
/** Achsenbeschriftung: ganze Euro mit Tausenderpunkt (de-DE „compact“ lässt ihn unter 10.000 weg). */
export const formatCurrencyAxis = (value: number) => eurAxis.format(value);
export const formatDate = (value: Date | string) => dateFmt.format(new Date(value));
export const formatPercentChange = (value: number) => pct.format(value);
/** Anzahl mit Einzahl oder Mehrzahl, etwa „1 Fehlversuch“, „3 Fehlversuche“ */
export const formatCount = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

const dateTimeShort = new Intl.DateTimeFormat("de-DE", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Berlin",
});

export const formatDateTimeShort = (value: Date | string) => dateTimeShort.format(new Date(value));
