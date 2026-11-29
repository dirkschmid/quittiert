import { redirect } from "next/navigation";

/** Früher eigener Menüpunkt, jetzt Teil der Hilfe. Alte Links und Lesezeichen landen hier. */
export default function Page() {
  redirect("/hilfe/wie-die-app-rechnet");
}
