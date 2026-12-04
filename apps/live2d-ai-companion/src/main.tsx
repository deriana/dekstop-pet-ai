import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource/poppins/400.css";
import "@fontsource/poppins/500.css";
import "@fontsource/poppins/600.css";
import "@fontsource/poppins/700.css";
import { App } from "./App";
import { DashboardApp } from "./components/DashboardApp";
import "./index.css";

const params = new URLSearchParams(window.location.search);
const isDashboard = params.get("window") === "dashboard";

if (isDashboard) {
  document.documentElement.classList.add("mode-dashboard");
  document.body.classList.add("mode-dashboard");
}

// Disable browser/WebView zoom (Ctrl+Scroll, pinch, Ctrl +/-/0)
window.addEventListener(
  "wheel",
  (e) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
    }
  },
  { passive: false, capture: true },
);

window.addEventListener(
  "keydown",
  (e) => {
    if ((e.ctrlKey || e.metaKey) && ["+", "-", "=", "_", "0"].includes(e.key)) {
      e.preventDefault();
    }
  },
  { capture: true },
);

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {isDashboard ? <DashboardApp /> : <App />}
  </React.StrictMode>,
);
