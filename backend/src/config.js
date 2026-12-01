import dotenv from "dotenv";

dotenv.config();

export const config = {
  port: Number(process.env.PORT) || 4000,
  databaseUrl:
    process.env.DATABASE_URL ||
    "postgresql://postgres:postgres@localhost:5432/agentic_harness",
  aiServiceUrl: (process.env.AI_SERVICE_URL || "http://localhost:8000").replace(
    /\/+$/,
    ""
  ),
  corsOrigin: process.env.CORS_ORIGIN || "http://localhost:3000",
  topKChunks: Math.max(1, Number(process.env.TOP_K_CHUNKS) || 5),
  maxFileSizeBytes:
    Math.max(1, Number(process.env.MAX_FILE_SIZE_MB) || 25) * 1024 * 1024,
  maxFilesPerUpload: Math.max(1, Number(process.env.MAX_FILES_PER_UPLOAD) || 10),
};

