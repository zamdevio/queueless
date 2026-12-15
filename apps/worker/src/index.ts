import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { QueueDO } from "./do/QueueDO";
import { RateLimitDO } from "./do/RateLimitDO";
import type { Env } from "./env";
import { isAllowedOrigin, originGuard, parseAllowedOrigins, securityHeaders } from "./lib/http";
import branchRoutes from "./routes/branch";

const app = new Hono<{ Bindings: Env }>();

app.use("*", securityHeaders);
app.use("*", (c, next) =>
  cors({
    origin: (o) => (isAllowedOrigin(parseAllowedOrigins(c.env.ALLOWED_ORIGINS), o) ? o : null),
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization", "Last-Event-ID"],
    credentials: false,
    maxAge: 600,
  })(c, next),
);
app.use("*", originGuard);
app.use(
  "/api/*",
  bodyLimit({
    maxSize: 2 * 1024,
    onError: (c) => c.json({ error: "Request body too large.", code: "too_large" }, 413),
  }),
);

app.get("/", (c) => c.json({ ok: true, service: "queueless" }));
app.get("/health", (c) => c.json({ ok: true, service: "queueless" }));
app.route("/api/branches", branchRoutes);

app.notFound((c) => c.json({ error: "Not found.", code: "not_found" }, 404));
app.onError((err, c) => {
  // Log the error class and message only: never headers, IPs or bodies.
  console.error("unhandled", err.name, err.message);
  return c.json({ error: "Something went wrong. Please try again.", code: "internal" }, 500);
});

export { app, QueueDO, RateLimitDO };
export default { fetch: app.fetch } satisfies ExportedHandler<Env>;
