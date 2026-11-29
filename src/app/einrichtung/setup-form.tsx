"use client";

import { useActionState, useState } from "react";
import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { completeSetup, type SetupState } from "@/features/setup-actions";

export function SetupForm({ minLength }: { minLength: number }) {
  const [state, action, pending] = useActionState<SetupState | undefined, FormData>(completeSetup, undefined);
  const err = (f: SetupState["field"]) => (state?.field === f ? state?.error : undefined);
  // Gesteuerte Felder: React setzt ein Formular nach jedem Absenden zurück, bei einem Fehler soll nichts verloren gehen
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  return (
    <form action={action} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="code">Einrichtungs-Code</Label>
        <Input id="code" name="code" value={code} onChange={(e) => setCode(e.target.value)} autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false} placeholder="z. B. K7QM-4XPA" aria-invalid={!!err("code")} required className="font-mono tracking-wider uppercase placeholder:font-sans placeholder:tracking-normal placeholder:normal-case" />
        {err("code") && <p className="text-xs text-destructive">{err("code")}</p>}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="password">Neues Passwort</Label>
        <Input id="password" name="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={minLength} aria-invalid={!!err("password")} required />
        {err("password") ? <p className="text-xs text-destructive">{err("password")}</p> : <p className="text-xs text-muted-foreground">Mindestens {minLength} Zeichen.</p>}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="repeat">Passwort wiederholen</Label>
        <Input id="repeat" name="repeat" type="password" value={repeat} onChange={(e) => setRepeat(e.target.value)} autoComplete="new-password" aria-invalid={!!err("repeat")} required />
        {err("repeat") && <p className="text-xs text-destructive">{err("repeat")}</p>}
      </div>
      {state?.error && !state.field && <p className="text-sm text-destructive">{state.error}</p>}
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? <Spinner /> : <KeyRound />} Passwort festlegen und loslegen
      </Button>
    </form>
  );
}
