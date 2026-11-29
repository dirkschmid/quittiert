import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type TextFieldProps = Omit<React.ComponentProps<typeof Input>, "name"> & {
  name: string;
  label: string;
  description?: React.ReactNode;
  errors?: string[];
  /** Für Nummern, IBAN, Beträge: tabular-nums */
  numeric?: boolean;
  fieldClassName?: string;
};

export function TextField({
  name,
  label,
  description,
  errors,
  numeric,
  className,
  fieldClassName,
  required,
  ...props
}: TextFieldProps) {
  const id = `f-${name}`;
  const invalid = !!errors?.length;
  return (
    <Field data-invalid={invalid || undefined} className={fieldClassName}>
      <FieldLabel htmlFor={id}>
        {label}
        {required && <span className="text-muted-foreground">*</span>}
      </FieldLabel>
      <Input
        id={id}
        name={name}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? `${id}-error` : undefined}
        required={required}
        className={cn(numeric && "num", className)}
        {...props}
      />
      {description && !invalid && <FieldDescription>{description}</FieldDescription>}
      {invalid && <FieldError id={`${id}-error`}>{errors![0]}</FieldError>}
    </Field>
  );
}
