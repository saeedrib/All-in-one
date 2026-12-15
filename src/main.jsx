import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Capacitor } from "@capacitor/core";
import { App as NativeApp } from "@capacitor/app";
import { StatusBar, Style } from "@capacitor/status-bar";
import { Network } from "@capacitor/network";
import { SplashScreen } from "@capacitor/splash-screen";
import App from "./App.jsx";
import "./style.css";

function NativeNetworkBanner() {
  const [offline, setOffline] = useState(!navigator.onLine);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return undefined;
    let listener;
    Network.getStatus().then(status => setOffline(!status.connected)).catch(() => {});
    Network.addListener("networkStatusChange", status => setOffline(!status.connected))
      .then(handle => { listener = handle; });
    return () => { listener?.remove(); };
  }, []);

  if (!offline) return null;
  return <div role="status" style={{
    position:"fixed", top:"calc(env(safe-area-inset-top, 0px) + 8px)", left:"50%",
    transform:"translateX(-50%)", zIndex:1000000, padding:"9px 14px",
    borderRadius:999, background:"#252525", color:"#fff", fontSize:13,
    boxShadow:"0 4px 18px rgba(0,0,0,.22)", whiteSpace:"nowrap"
  }}>You are offline — some features may not work</div>;
}

async function startApp() {
  if (Capacitor.isNativePlatform()) {
    try {
      await StatusBar.setOverlaysWebView({ overlay: false });
      await StatusBar.setBackgroundColor({ color: "#f7f9fc" });
      await StatusBar.setStyle({ style: Style.Dark });
      await StatusBar.show();
    } catch (error) {
      console.warn("Status bar setup failed:", error);
    }

    NativeApp.addListener("backButton", ({ canGoBack }) => {
      if (canGoBack) window.history.back();
      else NativeApp.exitApp();
    }).catch(error => console.warn("Back button setup failed:", error));

    window.addEventListener("load", () => {
      SplashScreen.hide().catch(() => {});
    }, { once: true });
  }

  createRoot(document.getElementById("root")).render(
    <React.StrictMode>
      <NativeNetworkBanner />
      <App />
    </React.StrictMode>
  );
}

startApp();

// Keep the service worker for the browser/PWA version only.
if ("serviceWorker" in navigator && !Capacitor.isNativePlatform()) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  });
}
