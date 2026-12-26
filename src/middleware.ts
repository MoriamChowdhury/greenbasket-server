import type { RequestHandler } from "express";
import { fromNodeHeaders } from "better-auth/node";
import { auth } from "./auth.js";

export const requireRole = (...roles: string[]): RequestHandler => async (req, res, next) => {
  const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
  if (!session) return void res.status(401).json({ message: "Login required" });
  const { user } = session;
  if (user.isActive === false) return void res.status(403).json({ message: "Account deactivated" });
  if (roles.length && !roles.includes(String(user.role)))
    return void res.status(403).json({ message: "Access denied" });
  res.locals.user = user;
  next();
};