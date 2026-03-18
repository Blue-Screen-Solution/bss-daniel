import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("qr-generator", "routes/qr-generator.tsx"),
  route("success", "routes/success.tsx"),
  route("dashboard", "routes/dashboard.tsx"),
  route("prayer-feedback", "routes/prayer-feedback.tsx"),
] satisfies RouteConfig;
