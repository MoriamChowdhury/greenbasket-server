import { Router } from "express";
import mongoose from "mongoose";
import { requireRole } from "../middleware.js";
import { Order } from "../models.js";

const { Schema } = mongoose;
const schema = new Schema({
  product: { type: Schema.Types.ObjectId, required: true },
  user: { type: Schema.Types.ObjectId, required: true },
  name: String,
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, required: true, trim: true, maxlength: 500 },
}, { timestamps: true });
schema.index({ product: 1, user: 1 }, { unique: true });
const Review = mongoose.model("Review", schema);

const router = Router();

router.get("/reviews/:productId", async (req, res) => {
  const list = await Review.find({ product: String(req.params.productId) })
    .select("name rating comment createdAt").sort("-createdAt");
  const average = list.length ? list.reduce((s, r) => s + r.rating, 0) / list.length : 0;
  res.json({ average, list });
});

router.post("/reviews/:productId", requireRole("customer"), async (req, res) => {
  const product = String(req.params.productId);
  const user = res.locals.user.id;
  const bought = await Order.exists({ customer: user, status: "delivered", "items.product": product });
  if (!bought) return void res.status(403).json({ message: "You can review after this product is delivered" });

  const rating = Number(req.body?.rating);
  const comment = String(req.body?.comment ?? "").trim();
  if (!Number.isInteger(rating) || rating < 1 || rating > 5 || !comment) {
    return void res.status(400).json({ message: "Give a rating and a comment" });
  }
  await Review.updateOne(
    { product, user },
    { rating, comment: comment.slice(0, 500), name: res.locals.user.name },
    { upsert: true },
  );
  res.json({ message: "Review saved" });
});

export default router;