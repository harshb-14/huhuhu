// Dev only: forward /api (incl. the Clerk proxy at /api/__clerk) to the local backend.
const { createProxyMiddleware } = require("http-proxy-middleware");

module.exports = function (app) {
  app.use("/api", createProxyMiddleware({ target: process.env.REACT_APP_BACKEND_URL || "http://localhost:8001", changeOrigin: false }));
};
