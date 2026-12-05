import { redirect } from "next/navigation";

// Die Projektübersicht ist ein Reiter der Kundenseite; diese Adresse entsteht nur über die Breadcrumbs der Projektseite
export default function Page() {
  redirect("/kunden?tab=projekte");
}
