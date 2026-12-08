import { hash } from "bcryptjs";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/mongodb";
import User from "@/models/User";
import { TEXT } from "@/app/constants";
import { isDefaultAdminEmail, isValidEmail } from "@/lib/adminAccess";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: TEXT.api.requestJson }, { status: 400 });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: TEXT.api.register.invalidDetails }, { status: 400 });
  }

  const data = body as Record<string, unknown>;
  const firstName = typeof data.firstName === "string" ? data.firstName.trim() : "";
  const lastName = typeof data.lastName === "string" ? data.lastName.trim() : "";
  const email = typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
  const phone = typeof data.phone === "string" ? data.phone.trim() : "";
  const password = typeof data.password === "string" ? data.password : "";

  if (!firstName || firstName.length > 50 || !lastName || lastName.length > 50) {
    return NextResponse.json({ error: TEXT.api.register.name }, { status: 400 });
  }
  if (email && !isValidEmail(email)) {
    return NextResponse.json({ error: TEXT.api.register.email }, { status: 400 });
  }
  if (!/^[6-9]\d{9}$/.test(phone)) {
    return NextResponse.json({ error: TEXT.api.register.mobile }, { status: 400 });
  }
  if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/.test(password)) {
    return NextResponse.json(
      { error: TEXT.api.register.password },
      { status: 400 },
    );
  }

  try {
    await connectToDatabase();

    const passwordHash = await hash(password, 12);
    const name = `${firstName} ${lastName}`.trim();
    const role = isDefaultAdminEmail(email) ? "admin" : undefined;
    const user = await User.create({
      firstName,
      lastName,
      name,
      email: email || undefined,
      phone,
      passwordHash,
      role,
    });

    return NextResponse.json(
      { user: { id: user.id, name: user.name, email: user.email, phone: user.phone } },
      { status: 201 },
    );
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      return NextResponse.json(
        { error: TEXT.api.register.duplicate },
        { status: 409 },
      );
    }

    console.error("User registration failed:", error);
    return NextResponse.json(
      { error: TEXT.api.register.failed },
      { status: 500 },
    );
  }
}
