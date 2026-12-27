import { Router } from "express";
import mongoose from "mongoose";
import { requireRole } from "../middleware.js";
import { Cart, Order, Product } from "../models.js";

const router = Router();
type Line = {
  quantity: number;
  product: { _id: unknown; name: string; price: number; discountPrice?: number; store: unknown } | null;
};

router.post("/orders", requireRole("customer"), async (req, res) => {
  const { name, phone, address } = req.body ?? {};
  if (!String(name ?? "").trim() || !String(address ?? "").trim() || !/^01[3-9]\d{8}$/.test(String(phone))) {
    return void res.status(400).json({ message: "Give a name, address and valid phone number" });
  }
  const userId = res.locals.user.id;
  let problem = "";

  try {
    await mongoose.connection.transaction(async (session) => {
      problem = "";
      const cart = await Cart.findOne({ user: userId }).populate("items.product").session(session);
      const lines = ((cart?.items ?? []) as unknown as Line[]).filter((l) => l.product);
      if (!lines.length) {
        problem = "Cart is empty";
        throw new Error(problem);
      }

      const stores = new Map<string, Line[]>();
      for (const line of lines) {
        const p = line.product!;
        const updated = await Product.updateOne(
          { _id: p._id, stock: { $gte: line.quantity } },
          { $inc: { stock: -line.quantity } },
          { session },
        );
        if (!updated.modifiedCount) {
          problem = `${p.name} does not have enough stock`;
          throw new Error(problem);
        }
        stores.set(String(p.store), [...(stores.get(String(p.store)) ?? []), line]);
      }

      let n = 0;
      for (const [store, group] of stores) {
        const items = group.map((l) => ({
          product: l.product!._id,
          name: l.product!.name,
          price: l.product!.discountPrice ?? l.product!.price,
          quantity: l.quantity,
        }));
        const subtotal = group.reduce((s, l) => s + l.product!.price * l.quantity, 0);
        const payable = items.reduce((s, i) => s + i.price * i.quantity, 0);
        await new Order({
          orderNumber: `GB-${Date.now()}-${++n}-${Math.floor(Math.random() * 1000)}`,
          customer: userId,
          store,
          items,
          delivery: { name, phone, address },
          subtotal,
          discount: subtotal - payable,
          deliveryCharge: 60,
          total: payable + 60,
          paymentMethod: "cod",
        }).save({ session });
      }
      await Cart.deleteOne({ user: userId }).session(session);
    });
  } catch (error) {
    if (problem) return void res.status(400).json({ message: problem });
    throw error;
  }
  res.status(201).json({ message: "Order placed" });
});

export default router;