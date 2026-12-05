"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CustomersView } from "./customers-view";
import type { CustomerRow } from "./queries";

/**
 * Kundenliste. Projekte haben seit 0.96 einen eigenen Menüpunkt; ältere Links (?tab=projekte, ?projekt=<id>) führen
 * dorthin. ?kunde=<id> öffnet den Kunden weiterhin zum Bearbeiten.
 */
export function CustomersTabs({ customers }: { customers: CustomerRow[] }) {
  const params = useSearchParams();
  const router = useRouter();
  const focusCustomer = params.get("kunde");
  const legacyProject = params.get("projekt");
  const legacyTab = params.get("tab") === "projekte";
  useEffect(() => {
    if (legacyProject) router.replace(`/projekte/${legacyProject}`);
    else if (legacyTab) router.replace("/projekte");
  }, [legacyProject, legacyTab, router]);
  return <CustomersView customers={customers} focusCustomerId={focusCustomer} />;
}
