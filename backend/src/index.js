import cors from "cors";
import express from "express";
import { config } from "./config.js";
import { ensureSchema, pool } from "./db.js";
import { errorHandler } from "./middleware/errorHandler.js";
import chatRouter from "./routes/chat.js";
import documentsRouter from "./routes/documents.js";
import { checkAiHealth } from "./services/aiService.js";

const app = express();

app.use(
  cors({
    origin: config.corsOrigin,
  })
);
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", async (_req, res) => {
  const health = {
    status: "ok",
    database: false,
    aiService: null,
  };

  try {
    await pool.query("SELECT 1");
    health.database = true;
  } catch (err) {
    health.status = "degraded";
    health.databaseError = err.message;
  }

  try {
    health.aiService = await checkAiHealth();
  } catch (err) {
    health.status = "degraded";
    health.aiServiceError = err.message;
  }

  res.status(health.status === "ok" ? 200 : 503).json(health);
});

app.use("/api/documents", documentsRouter);
app.use("/api/chat", chatRouter);

app.use((_req, res) => {
  res.status(404).json({ error: "Route not found." });
});

app.use(errorHandler);

async function start() {
  try {
    await ensureSchema();
    console.log("PostgreSQL schema verified.");
  } catch (err) {
    console.warn(
      "Warning: Could not verify PostgreSQL schema at startup:",
      err.message
    );
  }

  app.listen(config.port, () => {
    console.log(`Agentic Harness backend listening on port ${config.port}`);
  });
}

start();

