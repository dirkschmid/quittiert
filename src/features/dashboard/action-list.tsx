import Link from "next/link";
import { CheckCircle2, ChevronRight, DatabaseBackup, FilePen, FileWarning, Gauge, HandCoins, Inbox, Landmark, MessageCircleQuestion, MessageSquareReply, Repeat, TriangleAlert } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Todo, TodoId } from "./types";

const ICONS: Record<TodoId, React.ElementType> = {
  overdue: TriangleAlert,
  correction: FileWarning,
  inbox: Inbox,
  clarify: MessageCircleQuestion,
  bank: Landmark,
  recurring: Repeat,
  followup: MessageSquareReply,
  downpayment: HandCoins,
  hours: Gauge,
  backup: DatabaseBackup,
  drafts: FilePen,
  vat: Landmark,
};

// Farbe nur, wo sie etwas bedeutet: Rose = überfällig, Amber = braucht bald Zuwendung, sonst ruhig
const ICON_TONES: Record<Todo["tone"], string> = {
  overdue: "text-status-overdue",
  open: "text-status-open",
  neutral: "text-muted-foreground",
};

/** „Handlungsbedarf“: nur, was wirklich auf dich wartet. Jede Zeile ist ein Link. */
export function ActionList({ todos }: { todos: Todo[] }) {
  return (
    <Card className="h-full gap-2 shadow-none">
      <CardHeader>
        <CardTitle>Handlungsbedarf</CardTitle>
        <CardDescription>{todos.length === 0 ? "Gerade nichts offen" : todos.length === 1 ? "Ein Punkt" : `${todos.length} Punkte`}</CardDescription>
      </CardHeader>
      <CardContent className="px-3">
        {todos.length === 0 ? (
          <div className="flex items-center gap-3 px-3 py-6 text-sm text-muted-foreground">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-status-paid-bg to-status-paid-bg/40 text-status-paid ring-1 ring-status-paid/15" aria-hidden>
              <CheckCircle2 className="size-5" />
            </span>
            <p>Alles erledigt. Zeit für eine Pause.</p>
          </div>
        ) : (
          <ul>
            {todos.map((todo, i) => {
              const Icon = ICONS[todo.id];
              return (
                <li key={`${todo.id}-${todo.href}`} className="stagger-in" style={{ "--i": i } as React.CSSProperties}>
                  <Link href={todo.href} className="group flex items-center gap-3 rounded-lg px-3 py-3 outline-none transition-colors hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring">
                    <Icon className={cn("size-4 shrink-0", ICON_TONES[todo.tone])} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{todo.title}</span>
                      {todo.detail && <span className="mt-0.5 block truncate text-sm text-muted-foreground">{todo.detail}</span>}
                    </span>
                    {todo.amount !== null && <span className="num shrink-0 text-sm font-medium">{formatCurrency(todo.amount)}</span>}
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
