import React from "react";
import { createRoot } from "react-dom/client";
import App from "../../../web/src/admin.core.jsx";
import "../../../web/src/styles.css";
import "./admin.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App mode="admin" />
  </React.StrictMode>
);
