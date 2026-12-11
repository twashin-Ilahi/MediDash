"use client";
import { useEffect, useState } from "react";
type InstallEvent = Event & {
  prompt: () => Promise<unknown>;
  userChoice: Promise<{ outcome: string }>;
};
export default function Install({ bn }: { bn: boolean }) {
  const [event, setEvent] = useState<InstallEvent | null>(null),
    [help, setHelp] = useState(false),
    [installed, setInstalled] = useState(false);
  useEffect(() => {
    const update = () =>
      setInstalled(
        matchMedia("(display-mode: standalone)").matches ||
          Boolean(
            (navigator as Navigator & { standalone?: boolean }).standalone,
          ),
      );
    const capture = (e: Event) => {
      e.preventDefault();
      setEvent(e as InstallEvent);
    };
    const done = () => {
      setInstalled(true);
      setHelp(false);
    };
    const timer = setTimeout(update, 0);
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", done);
    navigator.serviceWorker?.register("/sw.js").catch(() => {});
    return () => {
      clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", capture);
      window.removeEventListener("appinstalled", done);
    };
  }, []);
  if (installed) return null;
  return (
    <div className="install">
      <button
        onClick={async () => {
          if (event) {
            await event.prompt();
            const choice = await event.userChoice;
            setEvent(null);
            if (choice.outcome === "accepted") setInstalled(true);
          } else setHelp(!help);
        }}
      >
        {bn ? "অ্যাপ ইনস্টল করুন" : "Install app"}
      </button>
      {help && (
        <div className="install-help" role="status">
          <p>
            {bn
              ? "আইফোনে Safari-এর Share মেনু থেকে Add to Home Screen বেছে নিন। অ্যান্ড্রয়েডে Chrome-এর মেনুতে Install app বা Add to Home screen বেছে নিন।"
              : "On iPhone, open Safari’s Share menu and choose Add to Home Screen. On Android, open Chrome’s menu and choose Install app or Add to Home screen."}
          </p>
        </div>
      )}
    </div>
  );
}
