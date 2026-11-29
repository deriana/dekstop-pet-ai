import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./App";
import { DashboardApp } from "./components/DashboardApp";
import "./index.css";

const params = new URLSearchParams(window.location.search);
const isDashboard = params.get("window") === "dashboard";

if (isDashboard) {
  document.documentElement.classList.add("mode-dashboard");
  document.body.classList.add("mode-dashboard");
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {isDashboard ? <DashboardApp /> : <App />}
  </React.StrictMode>,
);
