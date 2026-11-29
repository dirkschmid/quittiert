-- Eine Schrift je Vorlage: die Mischung „Roboto + Mono“ entfällt, betroffene Vorlagen bekommen Technical Mono
UPDATE "DocumentTemplate" SET "fontFamily" = 'JetBrainsMono' WHERE "fontFamily" = 'RobotoPair';
