import { type RouteConfig, index, route } from "@react-router/dev/routes";

export default [
  index("routes/home.tsx"),
  route("map", "routes/map.tsx"),
  route("qr-generator", "routes/qr-generator.tsx"),
  route("success", "routes/success.tsx"),
  route("dashboard", "routes/dashboard.tsx"),
  route("admin/parking", "routes/admin-parking.tsx"),
  route("prayer-feedback", "routes/prayer-feedback.tsx"),
  route("campus-map", "routes/campus-map.tsx"),
] satisfies RouteConfig;
