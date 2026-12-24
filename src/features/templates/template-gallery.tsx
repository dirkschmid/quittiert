import Link from "next/link";
import { Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { CompanySettingsData } from "@/features/settings/queries";
import { formatDate } from "@/lib/format";
import { DocumentPreview } from "./document-preview";
import { NewTemplateButton } from "./new-template-button";
import type { listTemplates } from "./queries";
import { buildRenderModel } from "./render-model";
import { sampleDocument } from "./sample-document";
import { FONT_OPTIONS } from "./types";

const THUMB_ZOOM = 0.3;

export function TemplateGallery({
  templates,
  company,
}: {
  templates: Awaited<ReturnType<typeof listTemplates>>;
  company: CompanySettingsData | null;
}) {
  const doc = sampleDocument("INVOICE", company);
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 2xl:grid-cols-3">
      {templates.map((t) => (
        <Link
          key={t.id}
          href={`/vorlagen/${t.id}`}
          className="group flex flex-col overflow-hidden rounded-xl border bg-card transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <div className="flex justify-center overflow-hidden border-b bg-muted/50 px-4 pt-5 dark:bg-background">
            <div
              className="pointer-events-none overflow-hidden rounded-t-[2px] shadow-sm ring-1 ring-black/5 transition-transform group-hover:-translate-y-1"
              style={{ width: `${210 * THUMB_ZOOM}mm`, height: `${160 * THUMB_ZOOM}mm` }}
              aria-hidden
            >
              <div style={{ zoom: THUMB_ZOOM }}>
                <DocumentPreview template={t.config} model={buildRenderModel(t.config, company, doc)} maxPages={1} />
              </div>
            </div>
          </div>
          <div className="flex items-start justify-between gap-2 p-4">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{t.config.name}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {FONT_OPTIONS.find((f) => f.value === t.config.fontFamily)?.label} · geändert{" "}
                <span className="num">{formatDate(t.updatedAt)}</span>
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="size-3.5 rounded-full ring-1 ring-black/10" style={{ background: t.config.primaryColor }} />
              <span className="size-3.5 rounded-full ring-1 ring-black/10" style={{ background: t.config.secondaryColor }} />
              {t.isDefault && (
                <Badge variant="secondary" className="ml-1 gap-1">
                  <Star className="size-3 fill-current" /> Standard
                </Badge>
              )}
            </div>
          </div>
        </Link>
      ))}
      <NewTemplateButton variant="card" />
    </div>
  );
}
