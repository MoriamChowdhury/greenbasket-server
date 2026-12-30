import { Router } from "express";
import mongoose from "mongoose";
import { requireRole } from "../middleware.js";
import { Product } from "../models.js";

const Wishlist = mongoose.model("Wishlist", new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, required: true, unique: true },
  products: [{ type: mongoose.Schema.Types.ObjectId, ref: "Product" }],
}));

const router = Router();

router.get("/wishlist", requireRole("customer"), async (req, res) => {
  const list = await Wishlist.findOne({ user: res.locals.user.id }).populate({
    path: "products",
    populate: [{ path: "category", select: "name" }, { path: "store", select: "name" }],
  });
  res.json(list?.products ?? []);
});

router.post("/wishlist/:productId", requireRole("customer"), async (req, res) => {
  const product = await Product.findById(String(req.params.productId));
  if (!product) return void res.status(404).json({ message: "Product not found" });
  await Wishlist.updateOne(
    { user: res.locals.user.id },
    { $addToSet: { products: product._id } },
    { upsert: true },
  );
  res.json({ message: "Saved to wishlist" });
});

router.delete("/wishlist/:productId", requireRole("customer"), async (req, res) => {
  await Wishlist.updateOne(
    { user: res.locals.user.id },
    { $pull: { products: String(req.params.productId) } },
  );
  res.json({ message: "Removed from wishlist" });
});

export default router;