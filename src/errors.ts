import type { ErrorRequestHandler, NextFunction, Request, Response } from "express";
import { ZodError } from "zod";

export interface ErrorDetail {
  field: string;
  message: string;
}

export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: readonly ErrorDetail[];

  constructor(
    statusCode: number,
    code: string,
    message: string,
    options?: { details?: readonly ErrorDetail[]; cause?: unknown },
  ) {
    super(message, options?.cause !== undefined ? { cause: options.cause } : undefined);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = options?.details;
  }
}

interface BodyParserError {
  status: number;
  type: string;
}

function isBodyParserError(err: unknown): err is BodyParserError {
  if (typeof err !== "object" || err === null) return false;
  const candidate = err as { status?: unknown; type?: unknown };
  return (
    typeof candidate.status === "number" &&
    candidate.status >= 400 &&
    candidate.status < 500 &&
    typeof candidate.type === "string"
  );
}

const DB_UNAVAILABLE_CODES = new Set([
  "ECONNREFUSED",
  "ETIMEDOUT",
  "ENOTFOUND",
  "ECONNRESET",
  "57P01",
  "57P02",
  "57P03",
]);

function isDbUnavailableError(err: unknown): boolean {
  if (err instanceof AggregateError) {
    return err.errors.some((item) => isDbUnavailableError(item));
  }
  if (typeof err !== "object" || err === null) return false;
  const candidate = err as { code?: unknown; message?: unknown };
  if (typeof candidate.code === "string") {
    if (DB_UNAVAILABLE_CODES.has(candidate.code) || candidate.code.startsWith("08")) {
      return true;
    }
  }
  if (typeof candidate.message === "string") {
    if (
      candidate.message.includes("Connection terminated unexpectedly") ||
      candidate.message.includes("timeout expired")
    ) {
      return true;
    }
  }
  return false;
}

export function notFoundHandler(_req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(404, "NOT_FOUND", "Endpoint không tồn tại"));
}

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof ZodError) {
    const details: ErrorDetail[] = err.issues.map((issue) => ({
      field: issue.path.length > 0 ? issue.path.join(".") : "body",
      message: issue.message,
    }));
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Dữ liệu đầu vào không hợp lệ",
        details,
      },
    });
    return;
  }

  if (isBodyParserError(err)) {
    const code =
      err.type === "entity.parse.failed"
        ? "INVALID_JSON"
        : err.type === "entity.too.large"
          ? "PAYLOAD_TOO_LARGE"
          : "BAD_REQUEST";
    const message =
      err.type === "entity.parse.failed"
        ? "Body JSON không hợp lệ"
        : err.type === "entity.too.large"
          ? "Dữ liệu gửi lên quá lớn"
          : "Yêu cầu không hợp lệ";
    res.status(err.status).json({
      error: { code, message },
    });
    return;
  }

  if (err instanceof AppError) {
    if (err.statusCode >= 500 && err.cause !== undefined) {
      console.error(`[${req.method} ${req.originalUrl}] ${err.code}:`, err.cause);
    }
    res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
      },
    });
    return;
  }

  if (isDbUnavailableError(err)) {
    console.error(`[${req.method} ${req.originalUrl}] Database unavailable:`, err);
    res.status(503).json({
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "Cơ sở dữ liệu hiện không khả dụng",
      },
    });
    return;
  }

  console.error(`[${req.method} ${req.originalUrl}] Unhandled error:`, err);
  res.status(500).json({
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: "Đã xảy ra lỗi hệ thống",
    },
  });
};
