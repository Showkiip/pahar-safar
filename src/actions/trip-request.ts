"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/lib/form";
import { requireUser, requireVendor } from "@/lib/session";
import {
  acceptOfferFor,
  answerQuestionFor,
  askQuestionFor,
  closeRequestFor,
  createRequestFor,
  sendOfferFor,
  withdrawOfferFor,
} from "@/lib/trip-request-service";

// The website's side of trip requests. The rules live in trip-request-service, which
// the mobile app's API uses too.

function refreshed<T extends FormState>(result: T): T {
  if (!result.error && !result.fieldErrors) revalidatePath("/", "layout");
  return result;
}

export async function createTripRequest(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("/requests/new");
  const result = await createRequestFor(user, fd);
  if (!result.id) return result;
  revalidatePath("/", "layout");
  redirect(`/requests/${result.id}`);
}

export async function closeTripRequest(id: string): Promise<FormState> {
  const user = await requireUser("/requests");
  return refreshed(await closeRequestFor(user, id));
}

export async function acceptOffer(offerId: string): Promise<FormState> {
  const user = await requireUser("/requests");
  const result = await acceptOfferFor(user, offerId);
  if (result.error) return result;
  revalidatePath("/", "layout");
  redirect("/bookings");
}

export async function sendOffer(requestId: string, _: FormState, fd: FormData): Promise<FormState> {
  const vendor = await requireVendor(`/vendor/requests/${requestId}`);
  return refreshed(await sendOfferFor(vendor, requestId, fd));
}

export async function askQuestion(requestId: string, _: FormState, fd: FormData): Promise<FormState> {
  const vendor = await requireVendor(`/vendor/requests/${requestId}`);
  return refreshed(await askQuestionFor(vendor, requestId, fd));
}

export async function answerQuestion(questionId: string, _: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("/requests");
  return refreshed(await answerQuestionFor(user, questionId, fd));
}

export async function withdrawOffer(offerId: string): Promise<FormState> {
  const vendor = await requireVendor("/vendor/requests");
  return refreshed(await withdrawOfferFor(vendor, offerId));
}
