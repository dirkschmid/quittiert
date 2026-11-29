"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import { createTemplate } from "./actions";
import { TemplateThumb } from "./template-thumb";
import { TEMPLATE_PRESETS, type TemplatePreset } from "./types";

export function NewTemplateButton({ variant = "default" }: { variant?: "default" | "card" }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const create = (preset: TemplatePreset = "studio") =>
    startTransition(async () => {
      const res = await createTemplate(preset);
      if (res.ok && res.data) router.push(`/vorlagen/${res.data.id}`);
      else toast.error(res.message);
    });

  if (variant === "card") {
    return (
      <button
        type="button"
        onClick={() => create()}
        disabled={pending}
        className="flex min-h-72 flex-col items-center justify-center gap-3 rounded-xl border border-dashed text-muted-foreground transition-colors hover:border-ring hover:bg-card hover:text-foreground"
      >
        <span className="flex size-10 items-center justify-center rounded-lg border bg-background">
          {pending ? <Spinner /> : <Plus className="size-5" />}
        </span>
        <span className="text-sm font-medium">Neue Vorlage</span>
      </button>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" disabled={pending}>
          {pending ? <Spinner /> : <Plus />} Neue Vorlage <ChevronDown className="opacity-70" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        {(Object.keys(TEMPLATE_PRESETS) as TemplatePreset[]).map((key) => {
          const p = TEMPLATE_PRESETS[key];
          return (
            <DropdownMenuItem key={key} onSelect={() => create(key)} className="items-start gap-3 py-2">
              <TemplateThumb preset={key} color={p.colors.primaryColor} className="w-8 shrink-0" />
              <span className="min-w-0">
                <span className="block font-medium">{p.label}</span>
                <span className="block text-xs text-muted-foreground">{p.hint}</span>
              </span>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
