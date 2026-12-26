import React from "react";
import { createRoot } from "react-dom/client";
import App from "../../../web/src/App.business.jsx";
import "../../../web/src/styles.css";
import "./workspace.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App mode="business" />
  </React.StrictMode>
);
