import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { isValidEmail } from "@/lib/adminAccess";
import User from "@/models/User";

export const runtime = "nodejs";

export async function PATCH(request: Request) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ error: "Please log in." }, { status: 401 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid profile details." }, { status: 400 });
    }

    const data = body as Record<string, unknown>;
    const firstName = typeof data.firstName === "string" ? data.firstName.trim() : "";
    const lastName = typeof data.lastName === "string" ? data.lastName.trim() : "";
    const email = typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
    const phone = typeof data.phone === "string" ? data.phone.trim() : "";

    if (!firstName || firstName.length > 50 || !lastName || lastName.length > 50) {
      return NextResponse.json({ error: "First name and last name are required." }, { status: 400 });
    }
    if (!/^[6-9]\d{9}$/.test(phone)) {
      return NextResponse.json({ error: "Enter a valid 10-digit mobile number." }, { status: 400 });
    }
    if (email && !isValidEmail(email)) {
      return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
    }

    await connectToDatabase();
    const existingPhone = await User.findOne({ phone, _id: { $ne: user._id } }).select("_id");
    if (existingPhone) {
      return NextResponse.json({ error: "This mobile number is already registered." }, { status: 409 });
    }

    if (email) {
      const existingEmail = await User.findOne({ email, _id: { $ne: user._id } }).select("_id");
      if (existingEmail) {
        return NextResponse.json({ error: "This email is already registered." }, { status: 409 });
      }
    }

    const updated = await User.findByIdAndUpdate(
      user._id,
      {
        $set: {
          firstName,
          lastName,
          name: `${firstName} ${lastName}`.trim(),
          email: email || undefined,
          phone,
        },
      },
      { new: true, runValidators: true },
    ).select("firstName lastName name email phone role");

    if (!updated) {
      return NextResponse.json({ error: "User account not found." }, { status: 404 });
    }

    return NextResponse.json({
      user: {
        firstName: updated.firstName,
        lastName: updated.lastName,
        name: updated.name,
        email: updated.email || "",
        phone: updated.phone,
        role: updated.role,
      },
    });
  } catch (error) {
    console.error("Could not update profile:", error);
    return NextResponse.json({ error: "Could not update profile." }, { status: 500 });
  }
}
