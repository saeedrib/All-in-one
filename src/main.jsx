import React from "react";
import { createRoot } from "react-dom/client";
import { Capacitor } from "@capacitor/core";
import { StatusBar, Style } from "@capacitor/status-bar";
import App from "./App.jsx";
import UpdateGate from "./UpdateGate.jsx";
import "./style.css";

async function startApp() {
  if (Capacitor.isNativePlatform()) {
    try {
      await StatusBar.setOverlaysWebView({ overlay: false });
      await StatusBar.setBackgroundColor({ color: "#ffffff" });
      await StatusBar.setStyle({ style: Style.Dark });
    } catch {}
  }
  createRoot(document.getElementById("root")).render(<React.StrictMode><UpdateGate><App /></UpdateGate></React.StrictMode>);
}
startApp();

if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
