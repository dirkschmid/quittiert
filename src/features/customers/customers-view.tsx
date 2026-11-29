"use client";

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
import { CustomerSheet } from "./customer-sheet";
import type { ProjectRow } from "@/features/projects/queries";
import type { CustomerRow } from "./queries";

type TypeFilter = "ALL" | "COMPANY" | "PERSON" | "PUBLIC";

const displayName = (c: CustomerRow) => c.companyName ?? c.contactName ?? "—";

export function CustomersView({ customers, projects = [], focusCustomerId = null }: { customers: CustomerRow[]; projects?: ProjectRow[]; focusCustomerId?: string | null }) {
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

  const counts = useMemo(() => {
    const active = customers.filter((c) => !c.archivedAt);
    return {
      ALL: active.length,
      COMPANY: active.filter((c) => c.type === "COMPANY").length,
      PERSON: active.filter((c) => c.type === "PERSON").length,
      PUBLIC: active.filter((c) => c.leitwegId).length,
      archived: customers.length - active.length,
    };
  }, [customers]);

  const filtered = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    return customers.filter((c) => {
      if (!showArchived && c.archivedAt) return false;
      if (typeFilter === "COMPANY" && c.type !== "COMPANY") return false;
      if (typeFilter === "PERSON" && c.type !== "PERSON") return false;
      if (typeFilter === "PUBLIC" && !c.leitwegId) return false;
      if (!q) return true;
      return [c.customerNumber, c.companyName, c.contactName, c.email, c.city, c.zip, c.vatId, c.leitwegId]
        .filter(Boolean)
        .some((v) => v!.toLowerCase().includes(q));
    });
  }, [customers, deferredQuery, typeFilter, showArchived]);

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
      toast.success(res.message);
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
          <InputGroupAddon align="inline-end">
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

        <div className="flex items-center gap-2 xl:ml-auto">
          <Switch id="show-archived" checked={showArchived} onCheckedChange={setShowArchived} />
          <Label htmlFor="show-archived" className="text-sm font-normal text-muted-foreground">
            Archivierte <span className="num">({counts.archived})</span>
          </Label>
          <Button onClick={openNew} className="ml-auto h-9 px-3.5 xl:ml-3">
            <Plus /> Kunde anlegen
          </Button>
        </div>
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
                onOpen={() => openEdit(c)}
                className={cn(c.archivedAt && "opacity-60")}
                leading={
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-background text-muted-foreground">
                    {c.type === "COMPANY" ? <Building2 className="size-4" /> : <User className="size-4" />}
                  </div>
                }
                title={displayName(c)}
                subtitle={
                  <span className="flex items-center gap-2">
                    <span className="num shrink-0">{c.customerNumber}</span>
                    {c.type === "COMPANY" && c.contactName && <span className="truncate">· {c.contactName}</span>}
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
                      <Landmark className="size-3" aria-hidden /> XRechnung
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground">PDF</span>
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

      <CustomerSheet open={sheetOpen} onOpenChange={setSheetOpen} customer={editing} projects={projects} />
    </>
  );
}
