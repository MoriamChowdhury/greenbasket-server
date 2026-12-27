import { Router } from "express";
import { requireRole } from "../middleware.js";
import { Order, Product, Store, Transaction } from "../models.js";

const router = Router();
const myStore = (userId: string) => Store.findOne({ manager: userId });
const visible = { $or: [{ paymentMethod: "cod" as const }, { paymentStatus: "paid" as const }] };
const one = (condition: object) => ({ $sum: { $cond: [condition, 1, 0] } });

router.get("/manager/overview", requireRole("manager"), async (req, res) => {
  const store = await myStore(res.locals.user.id);
  if (!store) return void res.status(404).json({ message: "No store assigned" });
  const [p] = await Product.aggregate([
    { $match: { store: store._id } },
    { $group: { _id: null, total: { $sum: 1 },
      available: one({ $gt: ["$stock", 0] }),
      low: one({ $and: [{ $gt: ["$stock", 0] }, { $lte: ["$stock", 5] }] }),
      out: one({ $eq: ["$stock", 0] }) } },
  ]);
  const [o] = await Order.aggregate([
    { $match: { store: store._id, ...visible } },
    { $group: { _id: null, total: { $sum: 1 },
      pending: one({ $not: [{ $in: ["$status", ["delivered", "cancelled"]] }] }),
      completed: one({ $eq: ["$status", "delivered"] }),
      sales: { $sum: { $cond: [{ $eq: ["$paymentStatus", "paid"] }, "$total", 0] } } } },
  ]);
  res.json({
    "Total Products": p?.total ?? 0, "Available": p?.available ?? 0,
    "Low Stock": p?.low ?? 0, "Out of Stock": p?.out ?? 0,
    "Total Orders": o?.total ?? 0, "Pending": o?.pending ?? 0,
    "Completed": o?.completed ?? 0, "Total Sales (৳)": o?.sales ?? 0,
  });
});

router.get("/manager/orders", requireRole("manager"), async (req, res) => {
  const store = await myStore(res.locals.user.id);
  if (!store) return void res.json([]);
  res.json(await Order.find({ store: store._id, ...visible }).sort("-createdAt"));
});

router.patch("/manager/orders/:id", requireRole("manager"), async (req, res) => {
  const status = String(req.body?.status);
  if (!["confirmed", "processing", "ready", "out_for_delivery", "delivered", "cancelled"].includes(status)) {
    return void res.status(400).json({ message: "Invalid status" });
  }
  const store = await myStore(res.locals.user.id);
  const filter: Record<string, unknown> = {
    _id: String(req.params.id), store: store?._id, status: { $nin: ["delivered", "cancelled"] },
  };
  if (status === "cancelled") filter.paymentStatus = "unpaid";
  const order = store && (await Order.findOneAndUpdate(filter, { status }, { new: true }));
  if (!order) return void res.status(400).json({ message: "This order cannot be changed" });

  if (status === "cancelled") {
    for (const item of order.items) {
      await Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity ?? 0 } });
    }
  }
  if (status === "delivered" && order.paymentStatus === "unpaid") {
    await Order.updateOne({ _id: order._id }, { paymentStatus: "paid" });
    await Transaction.create({ transactionId: `COD-${order.orderNumber}`, order: order._id,
      amount: order.total, status: "paid", paidAt: new Date() });
  }
  res.json({ message: "Status updated" });
});

export default router;