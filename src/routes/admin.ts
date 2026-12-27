import { Router } from "express";
import mongoose from "mongoose";
import { db } from "../db.js";
import { requireRole } from "../middleware.js";
import { Order, Product, Store, Transaction } from "../models.js";

const router = Router();
const users = db.collection("user");
const visible = { $or: [{ paymentMethod: "cod" as const }, { paymentStatus: "paid" as const }] };

router.get("/admin/overview", requireRole("admin"), async (req, res) => {
  const [customers, managers, stores, products, orders, revenue] = await Promise.all([
    users.countDocuments({ role: "customer" }),
    users.countDocuments({ role: "manager" }),
    Store.countDocuments(),
    Product.countDocuments(),
    Order.aggregate([{ $match: visible }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
    Transaction.aggregate([{ $match: { status: "paid" } }, { $group: { _id: null, sum: { $sum: "$amount" } } }]),
  ]);
  const count = (skip: string[]) =>
    orders.filter((o) => !skip.includes(o._id)).reduce((n, o) => n + o.count, 0);
  res.json({
    stats: {
      "Customers": customers, "Store Managers": managers, "Stores": stores, "Products": products,
      "Total Orders": count([]), "Pending Orders": count(["delivered", "cancelled"]),
      "Delivered": orders.find((o) => o._id === "delivered")?.count ?? 0,
      "Revenue (৳)": revenue[0]?.sum ?? 0,
    },
    chart: orders.map((o) => ({ name: o._id, value: o.count })),
  });
});

router.get("/admin/managers", requireRole("admin"), async (req, res) => {
  res.json(await users.find({ role: "manager" }, { projection: { name: 1, email: 1, isActive: 1 } }).toArray());
});

router.patch("/admin/managers/:id", requireRole("admin"), async (req, res) => {
  await users.updateOne(
    { _id: new mongoose.Types.ObjectId(String(req.params.id)), role: "manager" },
    { $set: { isActive: req.body?.isActive === true } },
  );
  res.json({ message: "Manager updated" });
});

router.get("/admin/transactions", requireRole("admin"), async (req, res) => {
  const status = req.query.status;
  res.json(await Transaction.aggregate([
    { $match: status === "paid" || status === "unpaid" ? { status } : {} },
    { $sort: { createdAt: -1 } },
    { $lookup: { from: "orders", localField: "order", foreignField: "_id", as: "order" } },
    { $unwind: "$order" },
    { $lookup: { from: "user", localField: "order.customer", foreignField: "_id", as: "user" } },
    { $project: { transactionId: 1, amount: 1, status: 1,
      orderNumber: "$order.orderNumber", customer: { $first: "$user.name" } } },
  ]));
});

export default router;