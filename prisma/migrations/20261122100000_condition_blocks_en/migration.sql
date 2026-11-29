-- Textbausteine zweisprachig: englische Fassung für Angebote und Rechnungen auf Englisch
ALTER TABLE "ConditionBlock" ADD COLUMN "titleEn" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ConditionBlock" ADD COLUMN "textEn" TEXT NOT NULL DEFAULT '';

-- Grundbestand übersetzen (nur, wo noch keine englische Fassung steht)
UPDATE "ConditionBlock" SET "titleEn" = 'Payment', "textEn" = 'Payable within {zahlungsziel} days of the invoice date without deduction.' WHERE "key" = 'zahlung' AND "textEn" = '';
UPDATE "ConditionBlock" SET "titleEn" = 'Time and materials', "textEn" = 'Work is billed by the actual time spent, in quarter hours, with a record of activities. If an allowance looks insufficient, I will let you know before it is exceeded.' WHERE "key" = 'abrechnung_aufwand' AND "textEn" = '';
UPDATE "ConditionBlock" SET "titleEn" = 'Interim billing', "textEn" = 'For projects spanning several months, I invoice the work done or the completed sections monthly.' WHERE "key" = 'teilabrechnung' AND "textEn" = '';
UPDATE "ConditionBlock" SET "titleEn" = 'Cooperation', "textEn" = 'You provide content, access and approvals in good time. Any resulting delays postpone the agreed dates accordingly.' WHERE "key" = 'mitwirkung' AND "textEn" = '';
UPDATE "ConditionBlock" SET "titleEn" = 'Schedule', "textEn" = 'Dates apply from the complete provision of the required documents. Additional effort caused by delays on your side is billed by time spent.' WHERE "key" = 'termine' AND "textEn" = '';
UPDATE "ConditionBlock" SET "titleEn" = 'Changes', "textEn" = 'Change requests after approval or beyond the described scope are billed by agreement at the hourly rate of {stundensatz} net.' WHERE "key" = 'aenderungen' AND "textEn" = '';
UPDATE "ConditionBlock" SET "titleEn" = 'Acceptance', "textEn" = 'After completion, you review the work within 14 days. If you report no material defects during this period, the work is deemed accepted, at the latest when it is put into productive use.' WHERE "key" = 'abnahme' AND "textEn" = '';
UPDATE "ConditionBlock" SET "titleEn" = 'Estimates', "textEn" = 'Amounts marked as estimates are approximations. They become binding at the stated point in time; I will announce larger deviations in advance.' WHERE "key" = 'richtwerte' AND "textEn" = '';
UPDATE "ConditionBlock" SET "titleEn" = 'Expenses', "textEn" = 'Travel, accommodation and third-party services (e.g. licences, hosting) are not included and are charged at cost or as agreed.' WHERE "key" = 'nebenkosten' AND "textEn" = '';
UPDATE "ConditionBlock" SET "titleEn" = 'Rights of use', "textEn" = 'Upon full payment, you receive the simple, unlimited-in-time rights of use for the agreed purpose.' WHERE "key" = 'nutzungsrechte' AND "textEn" = '';
UPDATE "ConditionBlock" SET "titleEn" = 'Liability', "textEn" = 'I am liable without limitation for intent and gross negligence and for injury to life, body or health. In cases of slight negligence, I am only liable for breaches of essential contractual obligations, limited to the foreseeable damage typical for this type of contract.' WHERE "key" = 'haftung' AND "textEn" = '';
UPDATE "ConditionBlock" SET "titleEn" = 'Cancellation of on-site days', "textEn" = 'If an on-site day is cancelled less than 14 days in advance, I charge 50 %, less than 3 days in advance 100 % of the daily rate.' WHERE "key" = 'absage' AND "textEn" = '';
UPDATE "ConditionBlock" SET "titleEn" = 'Validity', "textEn" = 'This quote is valid until {gueltig_bis}.' WHERE "key" = 'gueltigkeit' AND "textEn" = '';
UPDATE "ConditionBlock" SET "titleEn" = 'Contract', "textEn" = 'Our cooperation is governed by a service agreement with a clear description of services. I work with my own equipment and organise my time independently.' WHERE "key" = 'vertrag' AND "textEn" = '';
UPDATE "ConditionBlock" SET "titleEn" = 'Data protection', "textEn" = 'For access to personal data, we conclude a data processing agreement.' WHERE "key" = 'datenschutz' AND "textEn" = '';
