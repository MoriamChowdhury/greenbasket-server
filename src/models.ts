import mongoose from "mongoose";

const { Schema, model } = mongoose;
const ref = (name: string) => ({ type: Schema.Types.ObjectId, ref: name, required: true });
const str = { type: String, required: true, trim: true };
const num = { type: Number, required: true, min: 0 };
const opts = { timestamps: true };

export const Store = model("Store", new Schema({
  name: str, address: String,
  manager: { type: Schema.Types.ObjectId, unique: true, sparse: true },
}, opts));

export const Category = model("Category", new Schema({ name: { ...str, unique: true } }, opts));

export const Product = model("Product", new Schema({
  name: str, description: str, image: str, unit: str,
  price: num, discountPrice: { type: Number, min: 0 }, stock: num,
  category: ref("Category"), store: ref("Store"),
}, opts));

export const Cart = model("Cart", new Schema({
  user: { type: Schema.Types.ObjectId, required: true, unique: true },
  items: [{ product: ref("Product"), quantity: { type: Number, min: 1, default: 1 } }],
}, opts));

export const Order = model("Order", new Schema({
  orderNumber: { ...str, unique: true },
  customer: { type: Schema.Types.ObjectId, required: true },
  store: ref("Store"),
  items: [{ product: ref("Product"), name: String, price: Number, quantity: Number }],
  delivery: { name: str, phone: str, address: str },
  subtotal: num, discount: num, deliveryCharge: num, total: num,
  paymentMethod: { type: String, enum: ["cod", "online"], required: true },
  paymentStatus: { type: String, enum: ["unpaid", "paid"], default: "unpaid" },
  status: {
    type: String, default: "pending",
    enum: ["pending", "confirmed", "processing", "ready", "out_for_delivery", "delivered", "cancelled"],
  },
}, opts));

export const Transaction = model("Transaction", new Schema({
  transactionId: { ...str, unique: true }, order: ref("Order"), amount: num,
  status: { type: String, enum: ["unpaid", "paid"], default: "unpaid" }, paidAt: Date,
}, opts));