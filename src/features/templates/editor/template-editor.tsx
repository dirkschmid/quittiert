"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Copy, Eye, LayoutTemplate, MoreHorizontal, Palette, PanelBottom, RotateCcw, SlidersHorizontal, Star, Table2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { Spinner } from "@/components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import type { CompanySettingsData } from "@/features/settings/queries";
import { deleteTemplate, duplicateTemplate, setDefaultTemplate, updateTemplate } from "../actions";
import { templateFontVariables } from "../fonts";
import type { TemplateRecord } from "../queries";
import type { TemplateConfig } from "../types";
import { DesignPanel, FooterPanel, LayoutPanel, type SetField, TablePanel } from "./panels";
import { PreviewCanvas } from "./preview-canvas";

const TABS = [
  { value: "design", label: "Design", icon: Palette },
  { value: "layout", label: "Layout", icon: LayoutTemplate },
  { value: "table", label: "Tabelle", icon: Table2 },
  { value: "footer", label: "Fußzeile", icon: PanelBottom },
] as const;

export function TemplateEditor({ template, company }: { template: TemplateRecord; company: CompanySettingsData | null }) {
  const router = useRouter();
  const [saved, setSaved] = useState<TemplateConfig>(template.config);
  const [config, setConfig] = useState<TemplateConfig>(template.config);
  const [pending, startTransition] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [leaving, setLeaving] = useState(false);
  // Handy: eine Ansicht zur Zeit über die volle Höhe statt zweier halber mit je eigenem Scrollen
  const [view, setView] = useState<"edit" | "preview">("edit");

  const dirty = useMemo(() => JSON.stringify(config) !== JSON.stringify(saved), [config, saved]);

  // „Speichern“ und „Verwerfen“ verschwinden danach: den Fokus auf das Menü daneben legen, statt ihn zu verlieren
  const menuRef = useRef<HTMLButtonElement>(null);
  const discard = () => {
    setConfig(saved);
    menuRef.current?.focus();
  };

  const set: SetField = useCallback((key, value) => setConfig((c) => ({ ...c, [key]: value })), []);

  const save = useCallback(() => {
    if (pending) return;
    const snapshot = config;
    // Vorher merken: Während des Speicherns ist der Knopf gesperrt und gibt den Fokus ab
    const fromButton = !!document.activeElement?.closest("[data-save]");
    startTransition(async () => {
      const res = await updateTemplate(template.id, snapshot);
      if (res.ok) {
        setSaved(snapshot);
        // Wer per ⌘S mitten im Feld speichert, bleibt dort
        if (fromButton) menuRef.current?.focus();
        toast.success(res.message);
      } else {
        const first = Object.values(res.fieldErrors ?? {})[0]?.[0];
        toast.error(res.message, { description: first });
      }
    });
  }, [config, pending, template.id]);

  // ⌘S / Strg+S speichert
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (dirty) save();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dirty, save]);

  // Warnung beim Verlassen mit ungespeicherten Änderungen
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const run = (fn: () => Promise<{ ok: boolean; message: string; data?: { id: string } }>, after?: (id?: string) => void) =>
    startTransition(async () => {
      const res = await fn();
      if (res.ok) {
        toast.success(res.message);
        after?.(res.data?.id);
      } else toast.error(res.message);
    });

  return (
    <div className={`flex h-[calc(100svh-3.5rem)] min-h-0 flex-col max-md:h-[calc(100svh-8.25rem-env(safe-area-inset-bottom))] ${templateFontVariables}`}>
      {/* Kopfzeile */}
      <div className="flex h-14 shrink-0 items-center gap-3 border-b bg-card px-4">
        <Button variant="ghost" size="icon" className="size-8" asChild>
          <Link
            href="/vorlagen"
            aria-label="Zurück zur Übersicht"
            onClick={(e) => {
              if (!dirty || e.metaKey || e.ctrlKey || e.shiftKey) return;
              e.preventDefault();
              setLeaving(true);
            }}
          >
            <ArrowLeft />
          </Link>
        </Button>
        <Input
          value={config.name}
          onChange={(e) => set("name", e.target.value)}
          className="h-8 w-auto min-w-0 max-w-64 flex-1 border-transparent bg-transparent px-2 text-sm font-semibold shadow-none hover:border-input focus-visible:border-ring"
          aria-label="Name des Layouts"
        />
        {template.isDefault && (
          <Badge variant="secondary" className="hidden gap-1 sm:inline-flex">
            <Star className="size-3 fill-current" /> Standard
          </Badge>
        )}

        <div className="ml-auto flex shrink-0 items-center gap-2">
          {/* Speichern erscheint erst mit einer Änderung, wie am Beleg: kein gesperrter Hauptknopf */}
          {dirty ? (
            <div className="flex gap-2 max-md:hidden">
              <Button variant="ghost" size="sm" onClick={discard} disabled={pending}>
                <RotateCcw /> Verwerfen
              </Button>
              <Button data-save size="sm" onClick={save} disabled={pending}>
                {pending && <Spinner />} Speichern
                <KbdGroup className="ml-1 hidden lg:inline-flex">
                  <Kbd className="bg-primary-foreground/15 text-primary-foreground">⌘S</Kbd>
                </KbdGroup>
              </Button>
            </div>
          ) : null}
          <span role="status" className={cn("text-xs whitespace-nowrap text-muted-foreground", dirty && "md:sr-only")}>
            {dirty ? "Nicht gespeichert" : "Gespeichert"}
          </span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button ref={menuRef} variant="outline" size="icon" className="size-8" aria-label="Weitere Aktionen">
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuItem disabled={template.isDefault} onSelect={() => run(() => setDefaultTemplate(template.id))}>
                <Star /> Als Standard festlegen
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => run(() => duplicateTemplate(template.id), (id) => id && router.push(`/vorlagen/${id}`))}>
                <Copy /> Duplizieren
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" disabled={template.isDefault} onSelect={() => setConfirmDelete(true)}>
                <Trash2 /> {template.isDefault ? "Löschen (nicht beim Standard)" : "Löschen"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Split-View */}
      <div className="shrink-0 border-b bg-card p-3 lg:hidden">
        <ToggleGroup type="single" variant="outline" value={view} onValueChange={(v) => v && setView(v as typeof view)} aria-label="Ansicht" className="w-full *:h-11 *:flex-1">
          <ToggleGroupItem value="edit">
            <SlidersHorizontal /> Bearbeiten
          </ToggleGroupItem>
          <ToggleGroupItem value="preview">
            <Eye /> Vorschau
          </ToggleGroupItem>
        </ToggleGroup>
      </div>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col lg:flex-row">
        <Tabs
          defaultValue="design"
          className={cn("flex min-h-0 w-full flex-1 flex-col gap-0 bg-card lg:w-[340px] lg:flex-none lg:border-r xl:w-[420px]", view === "preview" && "max-lg:hidden")}
        >
          <div className="border-b p-3">
            <TabsList className="grid w-full grid-cols-4">
              {TABS.map((tab) => (
                <TabsTrigger key={tab.value} value={tab.value} className="gap-1.5 text-xs">
                  <tab.icon className="size-3.5" />
                  {tab.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <TabsContent value="design" className="mt-0">
              <DesignPanel config={config} set={set} />
            </TabsContent>
            <TabsContent value="layout" className="mt-0">
              <LayoutPanel config={config} set={set} english={!!company?.documentsEnglish} legalForm={company?.legalForm} />
            </TabsContent>
            <TabsContent value="table" className="mt-0">
              <TablePanel config={config} set={set} />
            </TabsContent>
            <TabsContent value="footer" className="mt-0">
              <FooterPanel config={config} set={set} company={company} />
            </TabsContent>
          </div>
        </Tabs>

        <PreviewCanvas config={config} set={set} company={company} className={view === "edit" ? "max-lg:hidden" : undefined} />
      </div>

      {/* Handy: Speichern unten in Daumennähe, wie in den anderen Editoren */}
      {dirty && (
        <div className="flex shrink-0 gap-2 border-t bg-card p-3 md:hidden">
          <Button variant="outline" className="h-11" onClick={discard} disabled={pending}>
            <RotateCcw /> Verwerfen
          </Button>
          <Button data-save className="h-11 flex-1" onClick={save} disabled={pending}>
            {pending && <Spinner />} Speichern
          </Button>
        </div>
      )}

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{template.documentCount > 0 ? `Layout „${saved.name}“ ist in Gebrauch` : `Layout „${saved.name}“ löschen?`}</AlertDialogTitle>
            <AlertDialogDescription>
              {template.documentCount > 0
                ? `${template.documentCount} ${template.documentCount === 1 ? "Dokument verwendet" : "Dokumente verwenden"} dieses Layout. Deshalb lässt es sich nicht löschen.`
                : "Das Layout wird dauerhaft entfernt. Das lässt sich nicht rückgängig machen."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{template.documentCount > 0 ? "Schließen" : "Abbrechen"}</AlertDialogCancel>
            {template.documentCount === 0 && (
              <AlertDialogAction variant="destructive" onClick={() => run(() => deleteTemplate(template.id), () => router.push("/vorlagen"))}>
                Layout löschen
              </AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={leaving} onOpenChange={setLeaving}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Änderungen verwerfen?</AlertDialogTitle>
            <AlertDialogDescription>Am Layout ist etwas noch nicht gespeichert. Beim Verlassen geht es verloren.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hier bleiben</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                setConfig(saved);
                router.push("/vorlagen");
              }}
            >
              Verwerfen und verlassen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
