import express, { type Express } from "express";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";
import { accessKeyGuard, corsPolicy } from "./lib/access-control";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(corsPolicy());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", accessKeyGuard(), router);

export default app;
