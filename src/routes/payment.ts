import express, { Router } from "express";
import { Cart, Order, Product, Transaction } from "../models.js";

const router = Router();
const SSL = "https://sandbox.sslcommerz.com";
const form = express.urlencoded({ extended: false });
const find = (tranId: string) =>
  /^GB\d+$/.test(tranId) ? Transaction.find({ transactionId: new RegExp(`^${tranId}-`) }) : Promise.resolve([]);

export async function startPayment(tranId: string, amount: number, email: string,
  d: { name: string; phone: string; address: string }) {
  const callback = `${process.env.SERVER_URL}/api/payment`;
  const res = await fetch(`${SSL}/gwprocess/v4/api.php`, {
    method: "POST",
    body: new URLSearchParams({
      store_id: process.env.SSL_STORE_ID!, store_passwd: process.env.SSL_STORE_PASSWORD!,
      total_amount: amount.toFixed(2), currency: "BDT", tran_id: tranId,
      success_url: `${callback}/success`, fail_url: `${callback}/fail`, cancel_url: `${callback}/cancel`,
      cus_name: d.name, cus_email: email, cus_phone: d.phone, cus_add1: d.address,
      cus_city: "Chattogram", cus_country: "Bangladesh", shipping_method: "NO",
      product_name: "Groceries", product_category: "Grocery", product_profile: "general",
    }),
  });
  const data = (await res.json()) as { GatewayPageURL?: string };
  return data.GatewayPageURL;
}

// unpaid order cancel kore stock ferot dey
export async function release(tranId: string) {
  for (const t of await find(tranId)) {
    const order = await Order.findOneAndUpdate(
      { _id: t.order, paymentStatus: "unpaid", status: "pending" }, { status: "cancelled" });
    for (const item of order?.items ?? []) {
      await Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity ?? 0 } });
    }
  }
}

router.post("/payment/success", form, async (req, res) => {
  const tranId = String(req.body?.tran_id);
  const query = new URLSearchParams({
    val_id: String(req.body?.val_id), store_id: process.env.SSL_STORE_ID!,
    store_passwd: process.env.SSL_STORE_PASSWORD!, format: "json",
  });
  const check = (await (await fetch(`${SSL}/validator/api/validationserverAPI.php?${query}`)).json()) as
    { status?: string; tran_id?: string; currency_amount?: string };

  const list = await find(tranId);
  const amount = list.reduce((s, t) => s + t.amount, 0);
  const valid = list.length > 0 && ["VALID", "VALIDATED"].includes(check.status ?? "") &&
    check.tran_id === tranId && Math.abs(Number(check.currency_amount) - amount) < 0.01;
  if (!valid) return void res.redirect(303, `${process.env.CLIENT_URL}/payment/fail`);

  const ids = list.map((t) => t.order);
  await Transaction.updateMany({ _id: { $in: list.map((t) => t._id) } }, { status: "paid", paidAt: new Date() });
  await Order.updateMany({ _id: { $in: ids } }, { paymentStatus: "paid" });
  const order = await Order.findById(ids[0]);
  if (order) await Cart.deleteOne({ user: order.customer });
  res.redirect(303, `${process.env.CLIENT_URL}/payment/success`);
});

for (const status of ["fail", "cancel"]) {
  router.post(`/payment/${status}`, form, async (req, res) => {
    await release(String(req.body?.tran_id));
    res.redirect(303, `${process.env.CLIENT_URL}/payment/${status}`);
  });
}

export default router;