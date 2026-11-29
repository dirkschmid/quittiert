"use server";

import { refresh } from "next/cache";
import { rotateCalendarToken } from "./token";

/** Neuen Link erzeugen: Der alte funktioniert ab sofort nicht mehr (z. B. wenn er in falsche Hände geraten ist). */
export async function renewCalendarLink(): Promise<void> {
  rotateCalendarToken();
  refresh();
}
