-- ZUGFeRD: archivierte Rechnungs-PDF enthält die E-Rechnung (PDF/A-3 mit factur-x.xml)
ALTER TABLE "Document" ADD COLUMN "archivedPdfZugferd" BOOLEAN NOT NULL DEFAULT false;
