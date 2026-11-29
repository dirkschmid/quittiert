"use client";

import { use, useActionState } from "react";
import { LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { login } from "@/features/auth-actions";

export function LoginForm({ searchParams }: { searchParams: Promise<{ weiter?: string }> }) {
  const { weiter } = use(searchParams);
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="weiter" value={weiter ?? "/"} />
      <Field data-invalid={!!state?.error || undefined}>
        <FieldLabel htmlFor="password">Passwort</FieldLabel>
        <Input id="password" name="password" type="password" autoComplete="current-password" required autoFocus aria-invalid={!!state?.error || undefined} />
        {state?.error && <FieldError>{state.error}</FieldError>}
      </Field>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? <Spinner /> : <LogIn />} Anmelden
      </Button>
    </form>
  );
}
