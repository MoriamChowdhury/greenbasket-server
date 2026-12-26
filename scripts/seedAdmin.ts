import mongoose from "mongoose";
import { db } from "../src/db.js";
import { auth } from "../src/auth.js";

const email = process.env.ADMIN_EMAIL!.toLowerCase();
if (!(await db.collection("user").findOne({ email }))) {
  await auth.api.signUpEmail({ body: { name: "Admin", email, password: process.env.ADMIN_PASSWORD! } });
}
await db.collection("user").updateOne({ email }, { $set: { role: "admin" } });
console.log("Admin ready");
await mongoose.disconnect();