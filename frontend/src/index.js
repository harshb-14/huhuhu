import React from "react";
import ReactDOM from "react-dom/client";
import "@/index.css";
import App from "@/App";
import { loadGtmWhenIdle } from "@/lib/gtm";

// Images fade in once decoded instead of painting top-to-bottom (see img rules in index.css). A data attribute, not a class: React rewrites className on re-render and would wipe it.
document.addEventListener("load", (e) => { if (e.target.tagName === "IMG") e.target.setAttribute("data-loaded", ""); }, true);
document.addEventListener("error", (e) => { if (e.target.tagName === "IMG") e.target.setAttribute("data-loaded", ""); }, true);

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

loadGtmWhenIdle();
