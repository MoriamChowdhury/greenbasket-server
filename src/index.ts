import express, { type ErrorRequestHandler } from "express";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./auth.js";
import { requireRole } from "./middleware.js";
import catalog from "./routes/catalog.js";
import products from "./routes/products.js";
const app = express();

app.all("/api/auth/*splat", toNodeHandler(auth)); // must be before express.json()
app.use(express.json());
app.use("/api", catalog, products);

app.get("/api/health", (req, res) => { res.json({ ok: true }); });
app.get("/api/me", requireRole(), (req, res) => { res.json(res.locals.user); });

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