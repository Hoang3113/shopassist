import { Router } from "express";
import type { NextFunction, Request, Response } from "express";
import { query } from "../db.ts";
import { AppError } from "../errors.ts";

export const healthRouter = Router();

healthRouter.get("/health", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    await query("SELECT 1");
    res.status(200).json({ status: "ok", database: "up" });
  } catch (err) {
    next(
      new AppError(503, "SERVICE_UNAVAILABLE", "Cơ sở dữ liệu hiện không khả dụng", {
        cause: err,
      }),
    );
  }
});
