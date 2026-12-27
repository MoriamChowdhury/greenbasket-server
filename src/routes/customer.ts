import { Router } from "express";
import mongoose from "mongoose";
import { requireRole } from "../middleware.js";
import { Order, Product } from "../models.js";

const router = Router();

router.get("/my/overview", requireRole("customer"), async (req, res) => {
  const customer = new mongoose.Types.ObjectId(String(res.locals.user.id));
  const [byStatus, recent] = await Promise.all([
    Order.aggregate([{ $match: { customer } }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
    Order.find({ customer }).sort("-createdAt").limit(5),
  ]);
  res.json({ byStatus, recent });
});

router.get("/my/orders", requireRole("customer"), async (req, res) => {
  res.json(await Order.find({ customer: res.locals.user.id }).populate("store", "name").sort("-createdAt"));
});

router.patch("/my/orders/:id/cancel", requireRole("customer"), async (req, res) => {
  const order = await Order.findOneAndUpdate(
    { _id: String(req.params.id), customer: res.locals.user.id, status: "pending", paymentMethod: "cod" },
    { status: "cancelled" },
  );
  if (!order) return void res.status(400).json({ message: "This order cannot be cancelled" });
  for (const item of order.items) {
    await Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity ?? 0 } });
  }
  res.json({ message: "Order cancelled" });
});

export default router;