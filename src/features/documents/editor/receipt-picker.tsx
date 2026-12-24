"use client";

import { useState } from "react";
import { Receipt } from "lucide-react";
import { Picker } from "@/components/picker";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { formatCurrency, formatDate } from "@/lib/format";
import { accountLabel } from "@/lib/skr03";
import { type BillableReceipt, rebillAmount } from "../receipt-lines";

/** Verbuchten Beleg als Position in die Rechnung übernehmen (Bahnfahrt, Hotel, Material). */
export function ReceiptPicker({ receipts, smallBusiness, onPick }: { receipts: BillableReceipt[]; smallBusiness: boolean; onPick: (r: BillableReceipt) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Picker
      open={open}
      onOpenChange={setOpen}
      title="Beleg übernehmen"
      description="Verbuchten Beleg als Position übernehmen"
      trigger={
        <Button type="button" variant="outline" size="sm">
          <Receipt /> Beleg übernehmen
        </Button>
      }
    >
      <Command>
        <CommandInput placeholder="Lieferant, Nummer oder Betrag …" />
        <CommandList>
          <CommandEmpty>Kein passender Beleg gefunden.</CommandEmpty>
          <CommandGroup heading="Verbucht und noch nicht weiterberechnet">
            {receipts.map((r) => {
              const amount = formatCurrency(rebillAmount(r, smallBusiness));
              return (
                <CommandItem
                  key={r.id}
                  value={r.id}
                  keywords={[r.supplierName ?? "", r.receiptNumber ?? "", accountLabel(r.account ?? "") ?? "", r.date ? formatDate(r.date) : "", amount]}
                  onSelect={() => {
                    onPick(r);
                    setOpen(false);
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate">{r.supplierName || "Ohne Lieferant"}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {[r.date && formatDate(r.date), r.account && accountLabel(r.account)].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <span className="num shrink-0 text-xs text-muted-foreground">{amount}</span>
                </CommandItem>
              );
            })}
          </CommandGroup>
        </CommandList>
      </Command>
      <p className="border-t px-3 py-2 text-xs text-muted-foreground">
        {smallBusiness ? "Übernommen wird der Bruttobetrag, weil du keine Vorsteuer abziehst." : "Übernommen wird der Nettobetrag. Es gilt der Steuersatz deiner Leistung, nicht der vom Beleg."}
      </p>
    </Picker>
  );
}
