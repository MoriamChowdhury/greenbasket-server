import express, { type ErrorRequestHandler } from "express";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./auth.js";
import { requireRole } from "./middleware.js";

const app = express();

app.all("/api/auth/*splat", toNodeHandler(auth)); // must be before express.json()
app.use(express.json());

app.get("/api/health", (req, res) => { res.json({ ok: true }); });
app.get("/api/me", requireRole(), (req, res) => { res.json(res.locals.user); });

app.use((req, res) => { res.status(404).json({ message: "Route not found" }); });
const onError: ErrorRequestHandler = (err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: "Something went wrong" });
};
app.use(onError);

if (!process.env.VERCEL) app.listen(process.env.PORT || 5000, () => console.log("Server running"));
export default app;