import { Router } from "express";
import mongoose from "mongoose";
import { requireRole } from "../middleware.js";
import { Cart, Order, Product, Transaction } from "../models.js";
import { release, startPayment } from "./payment.js";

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
  const method = req.body?.paymentMethod === "online" ? "online" : "cod";
  const tranId = `GB${Date.now()}${Math.floor(Math.random() * 1e6)}`;
  let amount = 0;
  let problem = "";

  try {
    await mongoose.connection.transaction(async (session) => {
      problem = "";
      amount = 0;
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
        const order = await new Order({
          orderNumber: `GB-${Date.now()}-${++n}-${Math.floor(Math.random() * 1000)}`,
          customer: userId,
          store,
          items,
          delivery: { name, phone, address },
          subtotal,
          discount: subtotal - payable,
          deliveryCharge: 60,
          total: payable + 60,
          paymentMethod: method,
        }).save({ session });

        if (method === "online") {
          amount += payable + 60;
          await new Transaction({ transactionId: `${tranId}-${n}`, order: order._id, amount: payable + 60 })
            .save({ session });
        }
      }
      if (method === "cod") await Cart.deleteOne({ user: userId }).session(session);
    });
  } catch (error) {
    if (problem) return void res.status(400).json({ message: problem });
    throw error;
  }

  if (method === "online") {
    const url = await startPayment(tranId, amount, res.locals.user.email, { name, phone, address })
      .catch(() => undefined);
    if (!url) {
      await release(tranId);
      return void res.status(502).json({ message: "Payment gateway unavailable" });
    }
    return void res.json({ url });
  }
  res.status(201).json({ message: "Order placed" });
});

export default router;