import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { DELIVERY_FEE, ORDER_NOTIFICATION_EMAIL, ORDER_NOTIFICATION_WHATSAPP } from "@/app/config/shop";
import { notifyOrderChannels } from "@/lib/orderNotifications";
import Order, { ORDER_PAYMENT_METHODS } from "@/models/Order";
import { PRODUCTS_BY_SLUG } from "@/app/config/products";
import { connectToDatabase } from "@/lib/mongodb";
import { getMenuAvailability } from "@/lib/menuAvailability";
import { TEXT } from "@/app/constants";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: TEXT.api.loginRequired }, { status: 401 });

    await connectToDatabase();
    const orders = await Order.find({ userId: user.id })
      .select("-screenshot -screenshotContentType")
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json({
      orders: orders.map((order) => ({
        id: String(order._id),
        items: order.items,
        total: order.total,
        transactionId: order.transactionId,
        paymentStatus: order.paymentStatus,
        orderStatus: order.orderStatus,
        createdAt: order.createdAt,
      })),
    });
  } catch (error) {
    console.error("Could not load order history:", error);
    return NextResponse.json({ error: TEXT.api.orders.loadFailed }, { status: 500 });
  }
}

export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: TEXT.api.orders.invalidSubmission }, { status: 400 });
  }

  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: TEXT.api.orders.loginBeforeOrder }, { status: 401 });

    const customerName = String(form.get("customerName") || "").trim();
    const mobile = String(form.get("mobile") || "").trim();
    const transactionId = String(form.get("transactionId") || "").trim();
    const rawPaymentMethod = String(form.get("paymentMethod") || "upi").trim().toLowerCase();
    const paymentMethod = (ORDER_PAYMENT_METHODS as readonly string[]).includes(rawPaymentMethod)
      ? rawPaymentMethod
      : "upi";
    const image = form.get("screenshot");
    let rawItems: unknown;
    try {
      rawItems = JSON.parse(String(form.get("items") || ""));
    } catch {
      return NextResponse.json({ error: TEXT.api.orders.invalidItems }, { status: 400 });
    }

    if (!customerName || customerName.length > 100 || !/^\+?[0-9]{10,15}$/.test(mobile) ||
      !transactionId || transactionId.length > 100 || !(image instanceof File) ||
      !["image/jpeg", "image/png", "image/webp"].includes(image.type) || image.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: TEXT.api.orders.invalidContact }, { status: 400 });
    }
    if (!Array.isArray(rawItems) || rawItems.length < 1 || rawItems.length > 30) {
      return NextResponse.json({ error: TEXT.api.orders.emptyOrTooMany }, { status: 400 });
    }

    const items = [];
    await connectToDatabase();
    const availability = await getMenuAvailability();
    for (const rawItem of rawItems) {
      if (!rawItem || typeof rawItem !== "object") {
        return NextResponse.json({ error: TEXT.api.orders.invalidItem }, { status: 400 });
      }
      const item = rawItem as Record<string, unknown>;
      const product = typeof item.slug === "string" ? PRODUCTS_BY_SLUG[item.slug] : undefined;
      const quantity = item.quantity;
      if (!product || !Number.isInteger(quantity) || Number(quantity) < 1 || Number(quantity) > 99) {
        return NextResponse.json({ error: TEXT.api.orders.invalidProductQuantity }, { status: 400 });
      }
      if (!availability[item.slug as string]) {
        return NextResponse.json({ error: TEXT.api.orders.unavailable(product.title) }, { status: 409 });
      }
      items.push({
        slug: product.slug,
        title: product.title,
        price: product.price,
        img: product.img,
        quantity: Number(quantity),
      });
    }

    const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0) + DELIVERY_FEE;
    const order = await Order.create({
      userId: user.id,
      customerName,
      mobile,
      items,
      total,
      paymentMethod,
      transactionId,
      screenshot: Buffer.from(await image.arrayBuffer()),
      screenshotContentType: image.type,
    });

    // Notify the shop owner by email and WhatsApp. Delivery failures must not
    // fail an order that is already saved, so they are only logged.
    const createdAt = order.createdAt instanceof Date ? order.createdAt : new Date();
    await notifyOrderChannels(
      {
        orderId: String(order._id),
        customerName,
        mobile,
        items: items.map(({ slug, title, price, quantity }) => ({ slug, title, price, quantity })),
        total,
        paymentMethod: paymentMethod === "bank" ? TEXT.checkout.bankPaymentMethod : TEXT.checkout.paymentMethod,
        transactionId,
        createdAt,
      },
      { emailRecipients: [ORDER_NOTIFICATION_EMAIL], whatsAppRecipient: ORDER_NOTIFICATION_WHATSAPP },
    ).catch((error: unknown) => {
      console.error("Could not send order notifications:", error);
    });

    return NextResponse.json({ orderId: String(order._id), total }, { status: 201 });
  } catch (error) {
    console.error("Order creation failed:", error);
    return NextResponse.json({ error: TEXT.api.orders.submitFailed }, { status: 500 });
  }
}
