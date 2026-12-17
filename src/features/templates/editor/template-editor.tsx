"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Copy, LayoutTemplate, MoreHorizontal, Palette, PanelBottom, RotateCcw, Star, Table2, Trash2 } from "lucide-react";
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

  const dirty = useMemo(() => JSON.stringify(config) !== JSON.stringify(saved), [config, saved]);

  const set: SetField = useCallback((key, value) => setConfig((c) => ({ ...c, [key]: value })), []);

  const save = useCallback(() => {
    if (pending) return;
    const snapshot = config;
    startTransition(async () => {
      const res = await updateTemplate(template.id, snapshot);
      if (res.ok) {
        setSaved(snapshot);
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
    <div className={`flex h-[calc(100svh-3.5rem)] min-h-0 flex-col ${templateFontVariables}`}>
      {/* Kopfzeile */}
      <div className="flex h-14 shrink-0 items-center gap-3 border-b bg-card px-4">
        <Button variant="ghost" size="icon" className="size-8" asChild>
          <Link href="/vorlagen" aria-label="Zurück zur Übersicht">
            <ArrowLeft />
          </Link>
        </Button>
        <Input
          value={config.name}
          onChange={(e) => set("name", e.target.value)}
          className="h-8 w-auto min-w-28 max-w-64 flex-1 border-transparent bg-transparent px-2 text-sm font-semibold shadow-none hover:border-input focus-visible:border-ring"
          aria-label="Name des Layouts"
        />
        {template.isDefault && (
          <Badge variant="secondary" className="hidden gap-1 sm:inline-flex">
            <Star className="size-3 fill-current" /> Standard
          </Badge>
        )}
        <span className="hidden shrink-0 text-xs whitespace-nowrap text-muted-foreground xl:inline">
          {pending ? "Speichert …" : dirty ? "Ungespeicherte Änderungen" : "Alle Änderungen gespeichert"}
        </span>

        <div className="ml-auto flex shrink-0 items-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => setConfig(saved)} disabled={!dirty || pending}>
            <RotateCcw /> <span className="hidden lg:inline">Verwerfen</span>
          </Button>
          <Button size="sm" onClick={save} disabled={!dirty || pending}>
            {pending && <Spinner />} Speichern
            <KbdGroup className="ml-1 hidden lg:inline-flex">
              <Kbd className="bg-primary-foreground/15 text-primary-foreground">⌘S</Kbd>
            </KbdGroup>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" className="size-8" aria-label="Weitere Aktionen">
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem disabled={template.isDefault} onSelect={() => run(() => setDefaultTemplate(template.id))}>
                <Star /> Als Standard festlegen
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => run(() => duplicateTemplate(template.id), (id) => id && router.push(`/vorlagen/${id}`))}>
                <Copy /> Duplizieren
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" disabled={template.isDefault} onSelect={() => setConfirmDelete(true)}>
                <Trash2 /> Löschen
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Split-View */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col lg:flex-row">
        <Tabs defaultValue="design" className="flex max-h-[45svh] min-h-0 w-full shrink-0 flex-col gap-0 border-b bg-card lg:max-h-none lg:w-[420px] lg:border-r lg:border-b-0">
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

        <PreviewCanvas config={config} set={set} company={company} />
      </div>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Layout „{saved.name}“ löschen?</AlertDialogTitle>
            <AlertDialogDescription>
              {template.documentCount > 0
                ? `Diese Vorlage wird von ${template.documentCount} Dokument(en) verwendet und kann nicht gelöscht werden.`
                : "Das Layout wird dauerhaft entfernt. Das lässt sich nicht rückgängig machen."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={template.documentCount > 0}
              onClick={() => run(() => deleteTemplate(template.id), () => router.push("/vorlagen"))}
            >
              Löschen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
