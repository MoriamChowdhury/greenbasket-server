import { Router } from "express";
import { db } from "../db.js";
import { requireRole } from "../middleware.js";
import { Category, Store } from "../models.js";

const router = Router();

router.get("/categories", async (req, res) => {
  res.json(await Category.find().sort("name"));
});

router.post("/categories", requireRole("admin"), async (req, res) => {
  res.status(201).json(await Category.create({ name: req.body?.name }));
});

router.get("/stores/mine", requireRole("manager"), async (req, res) => {
  const store = await Store.findOne({ manager: res.locals.user.id });
  if (!store) return void res.status(404).json({ message: "No store assigned" });
  res.json(store);
});

router.get("/stores", async (req, res) => {
  res.json(await Store.find().select("name address"));
});

router.post("/stores", requireRole("admin"), async (req, res) => {
  const { name, address, managerEmail } = req.body ?? {};
  const manager = await db.collection("user").findOne({
    email: String(managerEmail).toLowerCase(),
    role: "manager",
  });
  if (!manager) return void res.status(404).json({ message: "Manager not found" });
  res.status(201).json(await Store.create({ name, address, manager: manager._id }));
});

export default router;