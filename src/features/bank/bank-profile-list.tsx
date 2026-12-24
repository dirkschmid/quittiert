"use client";

import { useState, useTransition } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDateTimeShort } from "@/lib/format";
import { deleteBankProfile, renameBankProfile } from "./profile-actions";

type Row = { id: string; name: string; summary: string; lastUsedAt: string | null };

/** Bankprofile ansehen, umbenennen und löschen. */
export function BankProfileList({ profiles }: { profiles: Row[] }) {
  return (
    <ul className="divide-y text-sm">
      {profiles.map((p) => (
        <ProfileRow key={p.id} p={p} />
      ))}
    </ul>
  );
}

function ProfileRow({ p }: { p: Row }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(p.name);
  const [pending, start] = useTransition();
  const save = () =>
    start(async () => {
      const r = await renameBankProfile(p.id, name);
      if (r.ok) {
        toast.success(r.message);
        setEditing(false);
      } else toast.error(r.message);
    });
  const remove = () =>
    start(async () => {
      const r = await deleteBankProfile(p.id);
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });

  return (
    <li className="flex flex-wrap items-start gap-3 py-3">
      <div className="min-w-0 flex-1 space-y-1">
        {editing ? (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              save();
            }}
          >
            <Input value={name} onChange={(e) => setName(e.target.value)} aria-label="Name des Bankprofils" maxLength={80} className="h-8 max-w-64" autoFocus />
            <Button size="sm" type="submit" disabled={pending}>
              Speichern
            </Button>
            <Button size="sm" variant="ghost" type="button" onClick={() => { setName(p.name); setEditing(false); }}>
              Abbrechen
            </Button>
          </form>
        ) : (
          <p className="font-medium">{p.name}</p>
        )}
        <p className="text-xs text-muted-foreground">{p.summary}</p>
        <p className="text-xs text-muted-foreground">{p.lastUsedAt ? <>Zuletzt benutzt <span className="num">{formatDateTimeShort(p.lastUsedAt)}</span></> : "Noch nicht benutzt"}</p>
      </div>
      {!editing && (
        <div className="flex gap-1">
          <Button size="icon" variant="ghost" aria-label={`${p.name} umbenennen`} onClick={() => setEditing(true)}>
            <Pencil />
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button size="icon" variant="ghost" aria-label={`${p.name} löschen`} disabled={pending}>
                <Trash2 />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Bankprofil „{p.name}“ löschen?</AlertDialogTitle>
                <AlertDialogDescription>Schon importierte Umsätze bleiben. Beim nächsten Import dieses Formats fragt quittiert wieder nach den Spalten.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Abbrechen</AlertDialogCancel>
                <AlertDialogAction variant="destructive" onClick={remove}>Bankprofil löschen</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      )}
    </li>
  );
}
