"use client";

import { LoadError } from "@/components/load-error";

export default function ErrorPage({ error }: { error: unknown }) {
  return <LoadError error={error} />;
}
