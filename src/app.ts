import express from "express";
import type { Express } from "express";
import { errorHandler, notFoundHandler } from "./errors.ts";
import { faqsRouter } from "./routes/faqs.ts";
import { healthRouter } from "./routes/health.ts";

export function createApp(): Express {
  const app = express();

  app.use(express.json());
  app.use(healthRouter);
  app.use(faqsRouter);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
