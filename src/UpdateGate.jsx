import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import packageInfo from "../package.json";

const VERSION_URL = "https://all-in-one-ashen-pi.vercel.app/app-version.json";
const CURRENT_VERSION = packageInfo.version || "1.0.0";

function compareVersions(left = "0.0.0", right = "0.0.0") {
  const a = String(left).split(".").map(part => Number.parseInt(part, 10) || 0);
  const b = String(right).split(".").map(part => Number.parseInt(part, 10) || 0);
  for (let i = 0; i < 3; i += 1) {
    if ((a[i] || 0) > (b[i] || 0)) return 1;
    if ((a[i] || 0) < (b[i] || 0)) return -1;
  }
  return 0;
}

export default function UpdateGate({ children }) {
  const [update, setUpdate] = useState(null);
  const [forceUpdate, setForceUpdate] = useState(false);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return undefined;
    let alive = true;

    const checkForUpdate = async () => {
      try {
        const response = await fetch(VERSION_URL + "?t=" + Date.now(), {
          cache: "no-store",
          headers: { "Cache-Control": "no-cache" }
        });
        if (!response.ok) throw new Error("Version check unavailable");
        const data = await response.json();
        if (!data || !data.latestVersion || !data.minSupportedVersion || !data.downloadUrl) return;
        if (!alive) return;

        const mustUpdate = compareVersions(CURRENT_VERSION, data.minSupportedVersion) < 0;
        const updateAvailable = compareVersions(CURRENT_VERSION, data.latestVersion) < 0;
        setUpdate(updateAvailable ? data : null);
        setForceUpdate(mustUpdate);
      } catch {
        // A temporary network problem must not lock a user out of their account.
      }
    };

    checkForUpdate();
    const timer = window.setInterval(checkForUpdate, 15 * 60 * 1000);
    const onVisible = () => {
      if (document.visibilityState === "visible") checkForUpdate();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const showUpdate = Boolean(update && (forceUpdate || compareVersions(CURRENT_VERSION, update.latestVersion) < 0));
  return <>
    {children}
    {showUpdate && <div style={{position:"fixed",inset:0,zIndex:999999,background:"rgba(10,18,32,.78)",display:"grid",placeItems:"center",padding:20}}>
      <section role="dialog" aria-modal="true" aria-labelledby="app-update-title" style={{width:"100%",maxWidth:390,background:"#fff",color:"#172033",borderRadius:22,padding:24,boxShadow:"0 20px 70px rgba(0,0,0,.3)",fontFamily:"system-ui,sans-serif"}}>
        <div style={{width:54,height:54,borderRadius:16,background:"#e8f7ef",color:"#087443",display:"grid",placeItems:"center",fontSize:28,marginBottom:16}}>↑</div>
        <h2 id="app-update-title" style={{fontSize:23,lineHeight:1.2,margin:"0 0 10px"}}>{forceUpdate ? "Update required" : "A new version is available"}</h2>
        <p style={{fontSize:15,lineHeight:1.55,color:"#526071",margin:"0 0 12px"}}>{update.releaseNotes || "Update All In One to get the latest improvements and fixes."}</p>
        <p style={{fontSize:13,color:"#64748b",margin:"0 0 20px"}}>Installed: {CURRENT_VERSION} · Latest: {update.latestVersion}</p>
        <button onClick={() => window.open(update.downloadUrl, "_blank", "noopener,noreferrer")} style={{width:"100%",border:0,borderRadius:12,background:"#087443",color:"#fff",fontWeight:700,fontSize:16,padding:"14px 16px"}}>Download update</button>
        {!forceUpdate && <button onClick={() => setUpdate(null)} style={{width:"100%",border:0,background:"transparent",color:"#526071",fontWeight:600,padding:"13px 12px"}}>Not now</button>}
        {forceUpdate && <p style={{fontSize:12,color:"#64748b",lineHeight:1.45,margin:"14px 0 0"}}>You must install the new version to continue. Android will ask you to confirm the installation.</p>}
      </section>
    </div>}
  </>;
}
