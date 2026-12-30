import express, { type ErrorRequestHandler } from "express";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./auth.js";
import { requireRole } from "./middleware.js";
import catalog from "./routes/catalog.js";
import products from "./routes/products.js";
import upload from "./routes/upload.js";
import cart from "./routes/cart.js";
import orders from "./routes/orders.js";
import payment from "./routes/payment.js";
import customer from "./routes/customer.js";
import manager from "./routes/manager.js";
import admin from "./routes/admin.js";
import ai from "./routes/ai.js";
import wishlist from "./routes/wishlist.js";
import reviews from "./routes/reviews.js";

const app = express();

app.all("/api/auth/*splat", toNodeHandler(auth));
app.use(express.json()); // route gulor AGE thakte hobe
app.use("/api", catalog, products, upload);

app.get("/api/health", (req, res) => { res.json({ ok: true }); });
app.get("/api/me", requireRole(), (req, res) => { res.json(res.locals.user); });
app.use("/api", catalog, products, upload, cart);
app.use("/api", catalog, products, upload, cart, orders, payment,customer,manager,admin,ai,wishlist,reviews);

app.use((req, res) => { res.status(404).json({ message: "Route not found" }); });

const onError: ErrorRequestHandler = (err, req, res, next) => {
  console.error(err);
  if (err.name === "ValidationError" || err.name === "CastError" || err.code === 11000) {
    return void res.status(400).json({ message: "Invalid or duplicate data" });
  }
  res.status(500).json({ message: "Something went wrong" });
};
app.use(onError);

if (!process.env.VERCEL) app.listen(process.env.PORT || 5000, () => console.log("Server running"));
export default app;