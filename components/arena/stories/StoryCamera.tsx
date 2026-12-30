import { useEffect, useRef, useState } from "react";
import { Camera, SwitchCamera, X } from "lucide-react";
import { useArena } from "../../ArenaProvider";

export function StoryCamera({ choose, close }: { choose: (file: File) => void; close: () => void }) {
  const { locale, t } = useArena();
  const ta = locale === "ta";
  const video = useRef<HTMLVideoElement>(null);
  const [facing, setFacing] = useState<"user" | "environment">("environment");
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const node = video.current!;
    let active = true;
    let stream: MediaStream | undefined;
    const stop = () => {
      stream?.getTracks().forEach(track => track.stop());
      node.srcObject = null;
    };
    async function start() {
      try {
        const result = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false,
        });
        if (!active) {
          result.getTracks().forEach(track => track.stop());
          return;
        }
        stream = result;
        node.srcObject = result;
        await node.play();
        if (active) setReady(true);
      } catch {
        if (active) { stop(); setFailed(true); }
      }
    }
    void start();
    return () => { active = false; stop(); };
  }, [facing]);

  const capture = () => {
    const node = video.current;
    if (!node?.videoWidth) return;
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1920 / Math.max(node.videoWidth, node.videoHeight));
    canvas.width = Math.round(node.videoWidth * scale);
    canvas.height = Math.round(node.videoHeight * scale);
    const context = canvas.getContext("2d");
    if (!context) { setFailed(true); return; }
    context.drawImage(node, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(blob => {
      if (!video.current) return;
      if (blob) choose(new File([blob], "story.jpg", { type: "image/jpeg" }));
      else setFailed(true);
    }, "image/jpeg", 0.88);
  };

  return <div className="space-y-3">
    <video ref={video} className={`h-[48dvh] w-full rounded-xl bg-black object-contain ${failed ? "hidden" : ""}`} muted playsInline />
    {failed ? <>
      <p role="alert">{ta ? "கேமராவை அணுக முடியவில்லை. அனுமதியைச் சரிபார்க்கவும் அல்லது படத்தைத் தேர்ந்தெடுக்கவும்." : "Camera unavailable. Check permissions or choose an image."}</p>
      <input className="arena-field" type="file" capture="environment" accept="image/*" aria-label={ta ? "படம் எடு" : "Take photo"}
        onChange={e => { const file = e.target.files?.[0]; if (file) choose(file); }} />
    </> : !ready && <p role="status">{ta ? "கேமராவுக்கான அனுமதியை வழங்கவும்." : "Allow camera access to take a photo."}</p>}
    <div className="arena-row justify-center">
      <button type="button" className="arena-btn" aria-label={t("common.close")} onClick={close}><X size={20} /></button>
      {!failed && <>
        <button type="button" className="arena-btn bg-action text-white" disabled={!ready} onClick={capture}>
          <Camera size={20} />{ta ? "படம் எடு" : "Take photo"}
        </button>
        <button type="button" className="arena-btn" disabled={!ready} aria-label={ta ? "கேமராவை மாற்று" : "Switch camera"}
          onClick={() => { setReady(false); setFacing(facing === "user" ? "environment" : "user"); }}><SwitchCamera size={20} /></button>
      </>}
    </div>
  </div>;
}
