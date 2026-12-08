import mongoose, { Schema } from "mongoose";
import { isDefaultAdminEmail } from "@/lib/adminAccess";

const userSchema = new Schema(
  {
    firstName: { type: String, required: true, trim: true, maxlength: 50 },
    lastName: { type: String, required: true, trim: true, maxlength: 50 },
    name: { type: String, required: true, trim: true, maxlength: 101 },
    email: {
      type: String,
      required: false,
      unique: true,
      sparse: true,
      lowercase: true,
      trim: true,
    },
    phone: { type: String, required: true, unique: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ["customer", "shopkeeper", "admin"], default: "customer", required: true },
  },
  { timestamps: true },
);

userSchema.pre("validate", function enforceDefaultAdminRole() {
  if (isDefaultAdminEmail(this.email)) {
    this.role = "admin";
  }
});

const User = mongoose.models.User || mongoose.model("User", userSchema);

export default User;
