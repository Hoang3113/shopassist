import express from "express";
import type { Express } from "express";
import { config } from "./config.ts";
import { errorHandler, notFoundHandler } from "./errors.ts";
import { faqsRouter } from "./routes/faqs.ts";
import { healthRouter } from "./routes/health.ts";
import { createSearchRouter } from "./routes/search.ts";
import { loadAllFaqs } from "./search/loadFaqs.ts";

export function createApp(): Express {
  const app = express();

  app.use(express.json());
  app.use(healthRouter);
  app.use(faqsRouter);
  app.use(createSearchRouter({ loadFaqs: loadAllFaqs, threshold: config.searchThreshold }));
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
