import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.tsx";
import { ReadableModeProvider } from "./readable-mode/ReadableModeContext.tsx";
import "./index.css";
import "./readable-mode/readable-mode.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ReadableModeProvider>
      <App />
    </ReadableModeProvider>
  </React.StrictMode>
);
