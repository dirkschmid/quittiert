"use server";

import { refresh } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import { createAssetFromReceipt, createContribution, deleteAsset, disposeAsset, undoDisposal, type DisposalKind, type LifeInput } from "./core";

const done = <T,>(r: ActionResult<T>) => {
  if (r.ok) refresh();
  return r;
};

export async function createAssetFromReceiptAction(i: { receiptId: string; name: string; acquiredAt: string } & LifeInput) {
  return done(await createAssetFromReceipt(i));
}

export async function createContributionAction(i: { name: string; privateAcquiredAt: string; privateCost: number; contributedAt: string; fairValue?: number | null } & LifeInput) {
  return done(await createContribution(i));
}

export async function deleteAssetAction(id: string) {
  return done(await deleteAsset(id));
}

export async function disposeAssetAction(id: string, i: { kind: DisposalKind; date: string; value?: number | null }) {
  return done(await disposeAsset(id, i));
}

export async function undoDisposalAction(id: string) {
  return done(await undoDisposal(id));
}
