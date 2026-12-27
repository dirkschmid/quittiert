import { Field, FieldTitle } from "@/components/ui/field";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { AddressForm } from "@/lib/address-form";

/** Per Sie oder per Du, beim Kunden und je Dokument */
export function AddressFormField({ id, value, onChange, className }: { id: string; value: AddressForm; onChange: (v: "SIE" | "DU") => void; className?: string }) {
  return (
    <Field className={className}>
      <FieldTitle id={`${id}-address-form`}>Ansprache</FieldTitle>
      <ToggleGroup type="single" variant="outline" aria-labelledby={`${id}-address-form`} value={value === "DU" ? "DU" : "SIE"} onValueChange={(v) => v && onChange(v as "SIE" | "DU")} className="w-full">
        <ToggleGroupItem value="SIE" className={"flex-1 max-md:h-11 max-md:text-base"}>
          Per Sie
        </ToggleGroupItem>
        <ToggleGroupItem value="DU" className={"flex-1 max-md:h-11 max-md:text-base"}>
          Per Du
        </ToggleGroupItem>
      </ToggleGroup>
    </Field>
  );
}
