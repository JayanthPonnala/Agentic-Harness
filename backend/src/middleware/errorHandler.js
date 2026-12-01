import multer from "multer";

export class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
  }
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({
        error: "One or more uploaded files exceed the maximum allowed file size.",
      });
    }
    if (err.code === "LIMIT_FILE_COUNT") {
      return res.status(400).json({
        error: "Too many files selected in a single upload.",
      });
    }
    return res.status(400).json({ error: err.message });
  }

  const statusCode = err.statusCode || 500;
  const message = err.message || "Internal server error.";

  if (statusCode >= 500) {
    console.error("[Backend Error]", err);
  }

  return res.status(statusCode).json({ error: message });
}

