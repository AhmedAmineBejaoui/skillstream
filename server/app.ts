import express from "express";
import { registerRoutes } from "./routes";
import { requestLog } from "./middleware/request-log";

export async function createApp() {
  const app = express();
  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));
  app.use(requestLog);
  // registerRoutes installs the shared error handler after the API routes.
  await registerRoutes(app);
  return app;
}

export default await createApp();
