"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { FlaskConical } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { startWithSampleData } from "./actions";

/** Angebot in der Willkommenskarte einer leeren Installation: erst mit Beispieldaten ausprobieren */
export function SampleDataOffer() {
  const [pending, start] = useTransition();
  const router = useRouter();
  const load = () =>
    start(async () => {
      const res = await startWithSampleData();
      if (!res.ok) return void toast.error(res.message);
      toast.success(res.message);
      router.push("/");
    });
  return (
    <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-muted-foreground">
        <span className="font-medium text-foreground">Erst ausprobieren?</span> Lade eine ausgedachte Firma mit Rechnungen, Belegen und Zeiten. Du entfernst sie später mit einem
        Klick.
      </p>
      <Button variant="outline" onClick={load} disabled={pending} className="shrink-0">
        {pending ? <Spinner /> : <FlaskConical />} Mit Beispieldaten starten
      </Button>
    </div>
  );
}
