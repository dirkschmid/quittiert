"use client";

import { HeaderAction } from "@/components/header-action";
import { useScrollFade } from "@/hooks/use-scroll-fade";
import { useDeferredValue, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Archive, ArchiveRestore, Building2, Landmark, MoreHorizontal, Pencil, Plus, Search, User, Users } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Kbd } from "@/components/ui/kbd";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ListRow } from "@/components/list/list-row";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { setCustomerArchived } from "./actions";
import { CustomerDialog } from "./customer-dialog";
import type { CustomerRow } from "./queries";

type TypeFilter = "ALL" | "COMPANY" | "PERSON" | "PUBLIC";
const category = (c: CustomerRow): TypeFilter => (c.leitwegId ? "PUBLIC" : c.type === "PERSON" ? "PERSON" : "COMPANY");

const displayName = (c: CustomerRow) => c.companyName ?? c.contactName ?? "—";

export function CustomersView({ customers, focusCustomerId = null }: { customers: CustomerRow[]; focusCustomerId?: string | null }) {
  const fadeRef = useScrollFade<HTMLDivElement>();
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("ALL");
  const [showArchived, setShowArchived] = useState(false);
  // „+ Neu erstellen → Kunde“ verlinkt auf /kunden?neu
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [sheetOpen, setSheetOpen] = useState(() => searchParams.has("neu"));
  useEffect(() => {
    if (searchParams.has("neu")) router.replace(pathname, { scroll: false });
  }, [searchParams, router, pathname]);
  const [editing, setEditing] = useState<CustomerRow | null>(null);
  // ?kunde=<id> (globale Suche) → Bearbeiten-Sheet dieses Kunden öffnen
  const [handledFocus, setHandledFocus] = useState<string | null>(null);
  if (focusCustomerId !== handledFocus) {
    setHandledFocus(focusCustomerId);
    const target = focusCustomerId ? customers.find((c) => c.id === focusCustomerId) : undefined;
    if (target) {
      if (target.archivedAt) setShowArchived(true);
      setEditing(target);
      setSheetOpen(true);
    }
  }
  const [, startTransition] = useTransition();
  const searchRef = useRef<HTMLInputElement>(null);

  // "/" fokussiert die Suche
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "/" && !["INPUT", "TEXTAREA"].includes(t.tagName) && !t.isContentEditable) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // Überschneidungsfrei: Öffentliche Auftraggeber (mit Leitweg-ID) zählen nicht zusätzlich als Firma.
  // Die Zähler beziehen sich auf die Suche, damit sie zu dem passen, was darunter steht.
  const matched = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) =>
      [c.customerNumber, c.companyName, c.contactName, c.email, c.city, c.zip, c.vatId, c.leitwegId]
        .filter(Boolean)
        .some((v) => v!.toLowerCase().includes(q)),
    );
  }, [customers, deferredQuery]);

  const counts = useMemo(() => {
    const active = matched.filter((c) => !c.archivedAt);
    const visible = showArchived ? matched : active;
    return {
      ALL: visible.length,
      COMPANY: visible.filter((c) => category(c) === "COMPANY").length,
      PERSON: visible.filter((c) => category(c) === "PERSON").length,
      PUBLIC: visible.filter((c) => category(c) === "PUBLIC").length,
      archived: matched.length - active.length,
    };
  }, [matched, showArchived]);

  const filtered = useMemo(
    () => matched.filter((c) => (showArchived || !c.archivedAt) && (typeFilter === "ALL" || category(c) === typeFilter)),
    [matched, typeFilter, showArchived],
  );

  const openNew = () => {
    setEditing(null);
    setSheetOpen(true);
  };
  const openEdit = (c: CustomerRow) => {
    setEditing(c);
    setSheetOpen(true);
  };
  const toggleArchive = (c: CustomerRow) =>
    startTransition(async () => {
      const res = await setCustomerArchived(c.id, !c.archivedAt);
      // Umkehrbar, deshalb ohne Rückfrage, aber mit Weg zurück
      if (!res.ok) return void toast.error(res.message);
      toast.success(res.message, { action: { label: "Rückgängig", onClick: () => void setCustomerArchived(c.id, !!c.archivedAt).then((r) => (r.ok ? toast.success(r.message) : toast.error(r.message))) } });
    });

  const filters: { value: TypeFilter; label: string; icon?: React.ElementType }[] = [
    { value: "ALL", label: "Alle" },
    { value: "COMPANY", label: "Firmen", icon: Building2 },
    { value: "PERSON", label: "Privat", icon: User },
    { value: "PUBLIC", label: "Öffentlich", icon: Landmark },
  ];

  return (
    <>
      <div className="mb-6 flex flex-col gap-3 xl:flex-row xl:items-center">
        {/* Handy: Hauptaktion zuoberst wie auf allen Listenseiten, die Zeile mit dem Archiv-Schalter bleibt schmal */}
        <Button onClick={openNew} className="h-11 md:hidden">
          <Plus /> Kunde anlegen
        </Button>
        <InputGroup className="h-9 bg-card xl:max-w-xs">
          <InputGroupAddon>
            <Search />
          </InputGroupAddon>
          <InputGroupInput
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Kunden durchsuchen …"
            aria-label="Kunden durchsuchen"
          />
          {/* Tastenkürzel nur, wo es eine Tastatur gibt */}
          <InputGroupAddon align="inline-end" className="max-sm:hidden">
            <Kbd>/</Kbd>
          </InputGroupAddon>
        </InputGroup>

        <ToggleGroup
          type="single"
          variant="outline"
          size="sm"
          value={typeFilter}
          onValueChange={(v) => v && setTypeFilter(v as TypeFilter)}
          aria-label="Kundentyp filtern"
          ref={fadeRef}
          className="max-w-full overflow-x-auto bg-card [scrollbar-width:none]"
        >
          {filters.map((f) => (
            <ToggleGroupItem key={f.value} value={f.value} className="gap-1.5 px-3">
              {f.icon && <f.icon />}
              {f.label}
              <span className="num text-muted-foreground">{counts[f.value]}</span>
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

        <HeaderAction slot="kunden">
          <Button onClick={openNew}>
            <Plus /> Kunde anlegen
          </Button>
        </HeaderAction>
        {/* Der Schalter lohnt erst, wenn es Archivierte gibt */}
        {(showArchived || customers.some((c) => c.archivedAt)) && (
          <div className="flex items-center gap-2 xl:ml-auto">
              <Switch id="show-archived" checked={showArchived} onCheckedChange={setShowArchived} />
              <Label htmlFor="show-archived" className="text-sm font-normal text-muted-foreground">
                Archivierte <span className="num">({counts.archived})</span>
              </Label>
          </div>
        )}
      </div>

      <Card className="py-0 shadow-none">
        {filtered.length === 0 ? (
          <Empty className="py-16">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Users />
              </EmptyMedia>
              <EmptyTitle>{customers.length === 0 ? "Dein erster Kunde wartet schon" : "Niemand gefunden"}</EmptyTitle>
              <EmptyDescription>
                {customers.length === 0
                  ? "Leg ihn einmal an, danach füllen sich Angebote und Rechnungen fast von selbst."
                  : "Probier einen anderen Suchbegriff oder schau bei den archivierten Kunden nach."}
              </EmptyDescription>
            </EmptyHeader>
            {customers.length === 0 && (
              <EmptyContent>
                <Button onClick={openNew} variant="outline">
                  <Plus /> Kunde anlegen
                </Button>
              </EmptyContent>
            )}
          </Empty>
        ) : (
          <ul>
            {filtered.map((c) => (
              <ListRow
                key={c.id}
                href={`/kunden/${c.id}`}
                className={cn(c.archivedAt && "bg-muted/40")}
                leading={
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-background text-muted-foreground">
                    {c.type === "COMPANY" ? <Building2 className="size-4" /> : <User className="size-4" />}
                  </div>
                }
                title={displayName(c)}
                subtitle={
                  <span className="flex items-center gap-2">
                    <span className="min-w-0 md:truncate">
                      <span className="num">{c.customerNumber}</span>
                      {c.type === "COMPANY" && c.contactName && ` · ${c.contactName}`}
                    </span>
                    {c.archivedAt && <Badge variant="outline">Archiviert</Badge>}
                  </span>
                }
                meta={
                  c.zip || c.city ? (
                    <>
                      {c.zip} {c.city}
                    </>
                  ) : (
                    "—"
                  )
                }
                status={
                  c.leitwegId ? (
                    <span className="inline-flex h-5.5 items-center gap-1 rounded-full bg-status-paid-bg pr-2 pl-1.5 text-xs font-medium whitespace-nowrap text-status-paid">
                      <Landmark className="size-3" aria-hidden /> per XRechnung
                    </span>
                  ) : (
                    <span className="text-xs whitespace-nowrap text-muted-foreground">per PDF</span>
                  )
                }
                menu={
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="size-8" aria-label={`Aktionen für ${displayName(c)}`}>
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => openEdit(c)}>
                        <Pencil /> Bearbeiten
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onSelect={() => toggleArchive(c)}>
                        {c.archivedAt ? (
                          <>
                            <ArchiveRestore /> Wiederherstellen
                          </>
                        ) : (
                          <>
                            <Archive /> Archivieren
                          </>
                        )}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                }
              />
            ))}
          </ul>
        )}
      </Card>
      <p className="num mt-3 text-xs text-muted-foreground">
        {filtered.length} von {customers.length} Kunden
      </p>

      <CustomerDialog open={sheetOpen} onOpenChange={setSheetOpen} customer={editing} />
    </>
  );
}
