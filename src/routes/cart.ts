import { Router } from "express";
import { requireRole } from "../middleware.js";
import { Cart, Product } from "../models.js";

const router = Router();

router.get("/cart", requireRole("customer"), async (req, res) => {
  const cart = await Cart.findOne({ user: res.locals.user.id }).populate("items.product");
  const items = cart?.items.filter((i) => i.product) ?? [];
  res.json({ items, count: items.reduce((sum, i) => sum + i.quantity, 0) });
});

router.post("/cart", requireRole("customer"), async (req, res) => {
  const product = await Product.findById(String(req.body?.productId));
  if (!product) return void res.status(404).json({ message: "Product not found" });

  const userId = res.locals.user.id;
  const cart = (await Cart.findOne({ user: userId })) ?? new Cart({ user: userId, items: [] });
  const item = cart.items.find((i) => String(i.product) === String(product._id));
  if ((item?.quantity ?? 0) >= product.stock) {
    return void res.status(400).json({ message: "Not enough stock" });
  }
  if (item) item.quantity += 1;
  else cart.items.push({ product: product._id, quantity: 1 });
  await cart.save();
  res.status(201).json({ message: "Added to cart" });
});

export default router;