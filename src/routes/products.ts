import { Router } from "express";
import { isValidObjectId } from "mongoose";
import { requireRole } from "../middleware.js";
import { Product, Store } from "../models.js";

const router = Router();
const fields = ["name", "description", "image", "unit", "price", "discountPrice", "stock", "category"];
const pick = (body: Record<string, unknown> = {}) =>
  Object.fromEntries(fields.filter((f) => body[f] !== undefined).map((f) => [f, body[f]]));
const myStore = (userId: string) => Store.findOne({ manager: userId });
const badDiscount = (p: { price: number; discountPrice?: number | null }) =>
  p.discountPrice != null && p.discountPrice >= p.price;

// Shop page: search, category, price filter, sort, pagination
router.get("/products", async (req, res) => {
  const { search, category, min, max, sort } = req.query;
  const page = Math.max(Math.floor(Number(req.query.page)) || 1, 1);
  const limit = 8;
  const filter: Record<string, unknown> = {};
  if (search) filter.name = { $regex: String(search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
  if (category && isValidObjectId(category)) filter.category = category;
    if (min || max) {
    const price = { $ifNull: ["$discountPrice", "$price"] };
    filter.$expr = { $and: [
      { $gte: [price, Number(min) || 0] },
      { $lte: [price, Number(max) || 1e9] },
    ] };
  } filter.price = { $gte: Number(min) || 0, $lte: Number(max) || 1e9 };
    if (req.query.offer) filter.discountPrice = { $gt: 0 };
  const order = sort === "price_asc" ? "price" : sort === "price_desc" ? "-price" : "-createdAt";

  const [products, total] = await Promise.all([
    Product.find(filter).sort(order).skip((page - 1) * limit).limit(limit)
      .populate("category", "name").populate("store", "name"),
    Product.countDocuments(filter),
  ]);
  res.json({ products, total, page, pages: Math.ceil(total / limit) });
});

router.get("/products/mine", requireRole("manager"), async (req, res) => {
  const store = await myStore(res.locals.user.id);
  if (!store) return void res.status(404).json({ message: "No store assigned" });
  res.json(await Product.find({ store: store._id }).populate("category", "name").sort("-createdAt"));
});

router.get("/products/:id", async (req, res) => {
  const product = await Product.findById(String(req.params.id))
    .populate("category", "name").populate("store", "name address");
  if (!product) return void res.status(404).json({ message: "Product not found" });
  res.json(product);
});

router.post("/products", requireRole("manager"), async (req, res) => {
  const store = await myStore(res.locals.user.id);
  if (!store) return void res.status(404).json({ message: "No store assigned" });
  const product = new Product({ ...pick(req.body), store: store._id });
  if (badDiscount(product)) return void res.status(400).json({ message: "Discount must be less than price" });
  res.status(201).json(await product.save());
});

router.patch("/products/:id", requireRole("manager"), async (req, res) => {
  const store = await myStore(res.locals.user.id);
  const product = store && (await Product.findOne({ _id: String(req.params.id), store: store._id }));
  if (!product) return void res.status(404).json({ message: "Product not found" });
  product.set(pick(req.body));
  if (badDiscount(product)) return void res.status(400).json({ message: "Discount must be less than price" });
  res.json(await product.save());
});

router.delete("/products/:id", requireRole("manager"), async (req, res) => {
  const store = await myStore(res.locals.user.id);
  const product = store && (await Product.findOneAndDelete({ _id: String(req.params.id), store: store._id }));
  if (!product) return void res.status(404).json({ message: "Product not found" });
  res.json({ message: "Deleted" });
});

export default router;