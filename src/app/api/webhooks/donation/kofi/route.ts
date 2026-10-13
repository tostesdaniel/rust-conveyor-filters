import { NextResponse } from "next/server";
import { db } from "@/db";
import { recordDonation } from "@/services/donations/donors";
import {
  verifyKofiWebhook,
  type KoFiWebhookPayload,
} from "@/services/donations/kofi";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const dataString = formData.get("data");

    if (!dataString || typeof dataString !== "string") {
      return NextResponse.json(
        { error: "Invalid request format" },
        { status: 400 },
      );
    }

    const body: KoFiWebhookPayload = JSON.parse(dataString);

    const isValid = await verifyKofiWebhook(body);

    if (!isValid) {
      return NextResponse.json(
        { error: "Invalid webhook signature" },
        { status: 401 },
      );
    }

    await recordDonation(db, {
      email: body.email || null,
      platform: "kofi",
      type: body.type,
      amount: body.amount,
      currency: body.currency,
      transactionId: body.kofi_transaction_id,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Ko-fi webhook error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
