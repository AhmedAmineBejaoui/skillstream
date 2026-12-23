import express from "express";
import { registerRoutes } from "./routes";
import { requestLog } from "./middleware/request-log";

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

app.use(requestLog);

(async () => {
  const server = await registerRoutes(app);

  // Port d’écoute (par défaut 5000)
  const port = parseInt(process.env.PORT || "5000", 10);

  server.listen(port, "127.0.0.1", () => {
    console.log(`Serving on http://127.0.0.1:${port}`);
  });

  server.on("error", (err: any) => {
    if (err.code === "EADDRINUSE") {
      console.error(`❌ Port ${port} déjà utilisé`);
    } else {
      console.error("❌ Erreur serveur:", err);
    }
  });
})();
