import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import AppError from "../utils/AppError";
import type { FieldError } from "../utils/AppError";

const globalErrorHandler = (
  err: any,
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  let statusCode = 500;
  let message = "Internal Server Error";
  let errors: FieldError[] | undefined;

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
    errors = err.errors;
  } else if (err instanceof ZodError) {
    statusCode = 400;
    message = "Validation Error";
    errors = err.issues.map((issue) => ({
      field: issue.path.map(String).join(".") || "body",
      message: issue.message,
    }));
  } else if (
    err?.name === "JsonWebTokenError" ||
    err?.name === "TokenExpiredError"
  ) {
    statusCode = 401;
    message = "Invalid or expired authentication token";
  } else if (err instanceof SyntaxError && "body" in err) {
    statusCode = 400;
    message = "Invalid JSON payload";
  } else if (err?.code === "23505") {
    statusCode = 409;
    message = "Resource already exists";
  } else if (
    err?.code === "23514" ||
    err?.code === "22P02" ||
    err?.code === "22003" ||
    err?.code === "22007" ||
    err?.code === "22008"
  ) {
    statusCode = 400;
    message = "Request violates a data integrity rule";
  } else if (err?.code === "23503") {
    statusCode = 400;
    message = "Referenced resource does not exist";
  }

  if (statusCode >= 500) {
    console.error(err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(errors && errors.length ? { errors } : {}),
  });
};

export default globalErrorHandler;
