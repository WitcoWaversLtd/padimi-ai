import React from "react";
import { createRoot } from "react-dom/client";
import SuperApp from "./super-app.jsx";
import "./super-app.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode><SuperApp /></React.StrictMode>
);