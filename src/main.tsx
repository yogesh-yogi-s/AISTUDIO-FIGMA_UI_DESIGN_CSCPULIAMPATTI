import React from "react";
import ReactDOM from "react-dom/client";
import App from "./app/App";
import { applyThemeToDocument, readStoredTheme } from "./theme/ThemeProvider";
import "./index.css";

applyThemeToDocument(readStoredTheme());

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
