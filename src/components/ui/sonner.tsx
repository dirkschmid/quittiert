"use client"

import { useTheme } from "next-themes"
import { useEffect } from "react"
import { Toaster as Sonner, toast, type ToasterProps, useSonner } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

/** „Da fehlt noch etwas“, „Zum Verbuchen fehlt noch …“, „Das fehlt noch …“ */
const isMissing = (t: { type?: string; title?: unknown }) => t.type === "error" && typeof t.title === "string" && /fehlt noch/.test(t.title)

/** Hinweise auf Fehlendes sind mit dem nächsten Erfolg oder dem nächsten solchen Hinweis überholt. Andere Fehler bleiben stehen. */
function useDropOutdated() {
  const { toasts } = useSonner()
  const latest = toasts[0]
  useEffect(() => {
    if (!latest || !(latest.type === "success" || isMissing(latest))) return
    for (const t of toasts) if (t.id !== latest.id && isMissing(t)) toast.dismiss(t.id)
  }, [latest, toasts])
}

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()
  useDropOutdated()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      icons={{
        success: (
          <CircleCheckIcon className="size-4" />
        ),
        info: (
          <InfoIcon className="size-4" />
        ),
        warning: (
          <TriangleAlertIcon className="size-4" />
        ),
        error: (
          <OctagonXIcon className="size-4" />
        ),
        loading: (
          <Loader2Icon className="size-4 animate-spin" />
        ),
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
