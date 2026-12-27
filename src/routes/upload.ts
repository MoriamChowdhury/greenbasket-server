import express, { Router } from "express";
import { requireRole } from "../middleware.js";

const router = Router();

router.post("/upload", requireRole("manager"), express.raw({ type: "image/*", limit: "4mb" }), async (req, res) => {
  if (!Buffer.isBuffer(req.body) || !req.body.length) {
    return void res.status(400).json({ message: "Image required" });
  }
  const response = await fetch(`https://api.imgbb.com/1/upload?key=${process.env.IMGBB_API_KEY}`, {
    method: "POST",
    body: new URLSearchParams({ image: req.body.toString("base64") }),
  });
  const result = (await response.json()) as { data?: { url: string } };
  if (!result.data) return void res.status(502).json({ message: "Image upload failed" });
  res.json({ url: result.data.url });
});

export default router;