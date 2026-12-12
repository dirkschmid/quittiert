"use client";

import Link from "next/link";
import { ChevronDown, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { createActions } from "@/config/navigation";
import { useVisible } from "./work-profile";

export function CreateMenu() {
  const visible = useVisible();
  const [primary, ...rest] = createActions.filter(visible);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {/* Bewusst kein Primär-Button: die Hauptaktion gehört der jeweiligen Seite (DESIGN_PRINCIPLES §1) */}
        <Button variant="outline" className="gap-1.5 bg-card" aria-label="Neu erstellen">
          <Plus className="size-4" />
          <span className="hidden xl:inline">Neu</span>
          <ChevronDown className="hidden size-3.5 opacity-60 xl:block" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel className="text-xs text-muted-foreground">Neu erstellen</DropdownMenuLabel>
        <DropdownMenuItem asChild>
          <Link href={primary.href}>
            <primary.icon />
            {primary.title}
            <DropdownMenuShortcut>{primary.shortcut}</DropdownMenuShortcut>
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {rest.map((action) => (
          <DropdownMenuItem key={action.href} asChild>
            <Link href={action.href}>
              <action.icon />
              {action.title}
              <DropdownMenuShortcut>{action.shortcut}</DropdownMenuShortcut>
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
