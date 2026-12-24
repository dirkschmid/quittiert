"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { DocumentEditor } from "./document-editor";

/**
 * Editor für ein neues Dokument. Verlassene Seiten bleiben mit ihrem Zustand erhalten; ohne eigenen Schlüssel zeigte
 * „Rechnung schreiben“ nach dem Speichern wieder den alten Entwurf, und erneutes Speichern legte ein Doppel an.
 * Jeder Klick auf „schreiben“ beginnt deshalb leer, „Zurück“ im Browser stellt Angefangenes wieder her.
 */
export function NewDocumentEditor({ notes, ...props }: Omit<React.ComponentProps<typeof DocumentEditor>, "id"> & { notes: string[] }) {
  const { bfcacheId } = useRouter();
  // Dieselben Hinweise wie bei der Auswahl des Kunden im Editor
  const text = notes.join("\n");
  useEffect(() => {
    if (text) for (const n of text.split("\n")) toast.info(n, { id: n });
  }, [text, bfcacheId]);
  return <DocumentEditor key={bfcacheId} id={null} {...props} />;
}
