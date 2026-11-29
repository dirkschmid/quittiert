"use client";

/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import { ImageUp, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MAX_LOGO_BYTES } from "../schema";

const ACCEPT = ["image/png", "image/jpeg", "image/webp", "image/svg+xml"];

export function LogoDropzone({ value, onChange }: { value: string | null; onChange: (v: string | null) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const readFile = (file: File | undefined) => {
    if (!file) return;
    if (!ACCEPT.includes(file.type)) return toast.error("Bitte PNG, JPG, WebP oder SVG verwenden");
    if (file.size > MAX_LOGO_BYTES) return toast.error("Logo ist größer als 500 KB");
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result);
      // PDF-Renderer bettet nur PNG/JPEG ein → SVG & WebP hier in ein scharfes PNG umwandeln
      if (file.type === "image/png" || file.type === "image/jpeg") return onChange(dataUrl);
      try {
        const png = await rasterize(dataUrl);
        if (png.length > MAX_LOGO_BYTES * 1.37) return toast.error("Logo ist nach der Umwandlung zu groß");
        onChange(png);
      } catch {
        toast.error("Logo konnte nicht verarbeitet werden");
      }
    };
    reader.readAsDataURL(file);
  };

  if (value) {
    return (
      <div className="flex items-center gap-3 rounded-lg border p-3">
        <div className="flex h-14 w-24 items-center justify-center rounded-md border bg-white p-1.5">
          <img src={value} alt="Logo-Vorschau" className="max-h-full max-w-full object-contain" />
        </div>
        <div className="flex-1 text-xs text-muted-foreground">Logo hinterlegt</div>
        <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
          Ersetzen
        </Button>
        <Button type="button" variant="ghost" size="icon" className="size-8" onClick={() => onChange(null)} aria-label="Logo entfernen">
          <Trash2 />
        </Button>
        <input ref={inputRef} type="file" accept={ACCEPT.join(",")} hidden onChange={(e) => readFile(e.target.files?.[0])} />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => inputRef.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        readFile(e.dataTransfer.files[0]);
      }}
      className={cn(
        "flex w-full flex-col items-center gap-2 rounded-lg border border-dashed px-4 py-6 text-center transition-colors hover:bg-accent/60",
        dragging && "border-brand bg-brand/5",
      )}
    >
      <div className="flex size-9 items-center justify-center rounded-lg border bg-background">
        <ImageUp className="size-4 text-muted-foreground" />
      </div>
      <div className="text-sm font-medium">Logo hierher ziehen oder auswählen</div>
      <div className="text-xs text-muted-foreground">PNG, JPG, WebP oder SVG · max. 500 KB</div>
      <input ref={inputRef} type="file" accept={ACCEPT.join(",")} hidden onChange={(e) => readFile(e.target.files?.[0])} />
    </button>
  );
}

/** Zeichnet ein Bild (SVG/WebP) auf ein Canvas und liefert ein PNG (max. 1200 px breit, ≈ 300 dpi bei 100 mm). */
function rasterize(src: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || 600;
      const h = img.naturalHeight || 200;
      const scale = Math.min(1200 / w, 4);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("Canvas nicht verfügbar"));
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = reject;
    img.src = src;
  });
}
