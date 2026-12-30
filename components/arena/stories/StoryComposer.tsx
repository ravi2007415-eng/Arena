import { useEffect, useRef, useState, type FormEvent } from "react";
import { Archive, Camera, Check, ImagePlus, X } from "lucide-react";
import { colors, fonts, positions, stickers, type ExtendedStory, type StoryStyle } from "@/lib/story-features";
import { MEDIA_LIMIT, MEDIA_TYPES } from "@/lib/post-media";
import { useArena } from "../../ArenaProvider";
import { upload, useResource, write } from "../community-client";
import { StoryCamera } from "./StoryCamera";
import { palette, StoryFrame, useStoryDialog } from "./StoryFrame";
import { StoryViewer } from "./StoryViewer";

function ArchiveList() {
  const { locale, t } = useArena();
  const ta = locale === "ta";
  const { data, error, refresh } = useResource<{ data: ExtendedStory[] }>("/api/stories?archive=1");
  const [id, setId] = useState<string>();
  const items = data?.data ?? [];
  const index = items.findIndex(s => s.id === id);
  return <>
    <p className="py-2 text-sm text-muted">{ta ? "கடந்த 100 ஸ்டோரிகள். சிறப்புத் தொகுப்பில் சேர்த்தால் உங்கள் சுயவிவரத்தில் தெரியும்." :
      "Your last 100 expired stories. Highlights stay visible on your profile."}</p>
    {error ? <button type="button" className="arena-btn" onClick={refresh}>{t("common.tryAgain")}</button> :
      !data ? <p role="status">…</p> : !items.length && <p>{ta ? "காப்பகம் காலியாக உள்ளது." : "No archived stories yet."}</p>}
    {items.map(story => <button key={story.id} type="button" onClick={() => setId(story.id)}
      className="flex min-h-14 w-full items-center gap-3 border-b border-line text-left text-sm">
      <span className="shrink-0 text-muted">{new Date(story.createdAt).toLocaleDateString(ta ? "ta-IN" : "en-IN")}</span>
      <span className="truncate">{story.text || story.question || story.poll?.question ||
        (story.video ? (ta ? "காணொளி" : "Video") : (ta ? "புகைப்படம்" : "Photo"))}</span>
      {story.highlight && <span className="ml-auto" aria-label={ta ? "சிறப்புத் தொகுப்பு" : "Highlight"}>★</span>}
    </button>)}
    {index >= 0 && <StoryViewer archive key={id} group={items} index={index} refresh={refresh}
      close={() => setId(undefined)} next={() => setId(items[index + 1]?.id)} previous={() => setId(items[index - 1]?.id ?? id)} />}
  </>;
}

export function StoryComposer({ close, refresh }: { close: () => void; refresh: () => void }) {
  const { locale, t, showToast } = useArena();
  const ta = locale === "ta";
  const dialog = useStoryDialog();
  const picker = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"create" | "camera" | "archive">("create");
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [file, setFile] = useState<{ file: File; preview: string }>();
  const [style, setStyle] = useState<StoryStyle>({ color: "blue", font: "bold", position: "center", stickers: [] });
  const [kind, setKind] = useState<"none" | "poll" | "question" | "quiz">("none");
  const [answer, setAnswer] = useState(0);
  const [highlight, setHighlight] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [badImage, setBadImage] = useState("");
  const preview = file?.preview || (/^https?:\/\//i.test(url.trim()) ? url.trim() : "");
  const video = file?.file.type.startsWith("video/");
  const validOptions = options.every(s => s.trim()) && new Set(options.map(s => s.trim().normalize().toLowerCase())).size === options.length;
  const ready = kind === "none" ? !!(text.trim() || url.trim() || file || style.stickers.length || style.countdown) :
    !!prompt.trim() && (kind === "question" || validOptions);
  const title = mode === "archive" ? (ta ? "காப்பகம்" : "Archive") : (ta ? "ஸ்டோரி பகிர்" : "Share a story");

  useEffect(() => () => { if (file) URL.revokeObjectURL(file.preview); }, [file]);

  const choose = (next: File) => {
    setMode("create");
    if (!MEDIA_TYPES.includes(next.type) || next.size > MEDIA_LIMIT) { setError(t("social.mediaHint")); return; }
    setError("");
    setFile({ file: next, preview: URL.createObjectURL(next) });
    setUrl("");
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError("");
    const fields = {
      text: text.trim(), mediaUrl: file ? undefined : url.trim(), style,
      highlight, poll: kind === "poll" || kind === "quiz" ? { question: prompt, options, answer: kind === "quiz" ? answer : undefined } : undefined,
      question: kind === "question" ? prompt : undefined,
    };
    try {
      await write("/api/stories", file ? upload(file.file, fields) : fields);
      refresh();
      close();
      showToast({ title: ta ? "ஸ்டோரி பகிரப்பட்டது." : "Story shared.", variant: "success" });
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      setError(code === "429" ? (ta ? "பிறகு முயலவும்." : "Story limit reached. Try later.") :
        code === "401" ? t("common.signInRequired") : code === "413" ? t("social.mediaHint") :
        code === "400" ? (ta ? "உரை, கேள்வி மற்றும் கோப்பைச் சரிபார்க்கவும்." : "Check your text, question and media.") : t("common.tryAgain"));
    } finally { setBusy(false); }
  };
  const dismiss = () => {
    if (busy) return;
    if (mode === "create") close();
    else setMode("create");
  };

  return <dialog ref={dialog} aria-label={title} onCancel={e => { e.preventDefault(); dismiss(); }}
    onClick={e => { if (e.target === e.currentTarget) dismiss(); }}
    className="m-auto max-h-[96dvh] w-full max-w-[470px] rounded-2xl bg-background text-foreground backdrop:bg-black/65">
    <div className="px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
      <header className="sticky top-0 z-10 flex items-center gap-2 bg-background py-2">
        <h2 className="mr-auto font-bold">{title}</h2>
        {mode === "create" && <button type="button" className="flex min-h-11 items-center gap-1 text-sm text-link"
          disabled={busy} onClick={() => setMode("archive")}><Archive size={16} />{ta ? "காப்பகம்" : "Archive"}</button>}
        <button type="button" aria-label={t("common.close")} disabled={busy} onClick={dismiss} className="grid size-11 shrink-0 place-items-center"><X size={20} /></button>
      </header>
      {mode === "archive" ? <ArchiveList /> : mode === "camera" ? <StoryCamera choose={choose} close={dismiss} /> :
        <form onSubmit={submit}>
          <fieldset disabled={busy} className="min-w-0 space-y-2 text-sm">
            <div className="h-[clamp(11rem,30dvh,19rem)]" aria-label={ta ? "முன்னோட்டம்" : "Preview"}>
              <StoryFrame style={style} text={text || (!preview && !style.stickers.length ? (prompt || (ta ? "உங்கள் ஸ்டோரி" : "Your story")) : "")} media={!!preview} video={video}>
                {preview && (video ? <video playsInline controls muted src={preview} className="size-full object-contain" /> :
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={preview} referrerPolicy="no-referrer" alt="" onError={() => setBadImage(preview)} className="size-full object-contain" />)}
              </StoryFrame>
            </div>
            {preview && badImage === preview && <p role="alert">{ta ? "படத்தை ஏற்ற முடியவில்லை." : "Image failed to load."}</p>}
            <div className="arena-row">
              <button type="button" className="arena-btn flex-1" onClick={() => setMode("camera")}><Camera size={18} />{ta ? "கேமரா" : "Camera"}</button>
              <button type="button" className="arena-btn flex-1" onClick={() => picker.current?.click()}><ImagePlus size={18} />{ta ? "கோப்பு" : "Upload"}</button>
              <input ref={picker} type="file" accept={MEDIA_TYPES.join(",")} className="hidden" aria-label={t("social.mediaHint")}
                onChange={e => { const selected = e.target.files?.[0]; if (selected) choose(selected); e.target.value = ""; }} />
              {file && <button type="button" className="arena-btn" aria-label={ta ? "கோப்பை நீக்கு" : "Remove media"} onClick={() => setFile(undefined)}><X size={18} /></button>}
            </div>
            <p className="text-xs text-muted">{file && <span className="wrap-anywhere">{file.file.name} · </span>}{t("social.mediaHint")}</p>
            {!file && <input type="url" inputMode="url" className="arena-field" maxLength={2048} value={url} onChange={e => setUrl(e.target.value)}
              aria-label={ta ? "படம் URL" : "Image URL"} placeholder={ta ? "படம் URL (விருப்பம்)" : "Image URL (optional)"} />}
            <textarea rows={2} maxLength={300} value={text} onChange={e => setText(e.target.value)} className="arena-field resize-y"
              aria-label={ta ? "ஸ்டோரி உரை" : "Story text"} placeholder={ta ? "என்ன நடக்கிறது?" : "What's happening?"} />
            <div className="flex flex-wrap items-center justify-center" role="group" aria-label={ta ? "நிறம்" : "Color"}>
              {colors.map((color, i) => <button key={color} type="button" className="grid size-11 place-items-center"
                aria-pressed={style.color === color} aria-label={ta ? ["நீலம்", "இளஞ்சிவப்பு", "பச்சை", "தங்கம்", "வெள்ளை"][i] : color}
                onClick={() => setStyle({ ...style, color })}>
                <span style={{ background: palette[color][0] }} className="grid size-8 place-items-center rounded-full text-white">
                  {style.color === color && <Check size={18} />}
                </span>
              </button>)}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label>{ta ? "எழுத்துரு" : "Font"}
                <select className="arena-field" value={style.font} onChange={e => setStyle({ ...style, font: e.target.value as StoryStyle["font"] })}>
                  {fonts.map((f, i) => <option key={f} value={f}>{(ta ? ["தடித்த", "மரபு", "சம அகலம்"] : ["Bold", "Classic", "Mono"])[i]}</option>)}
                </select>
              </label>
              <label>{ta ? "இடம்" : "Position"}
                <select className="arena-field" value={style.position} onChange={e => setStyle({ ...style, position: e.target.value as StoryStyle["position"] })}>
                  {positions.map((p, i) => <option key={p} value={p}>{(ta ? ["மேலே", "நடுவில்", "கீழே"] : ["Top", "Center", "Bottom"])[i]}</option>)}
                </select>
              </label>
            </div>
            <div role="group" aria-label={ta ? "ஸ்டிக்கர்கள்" : "Stickers"} className="flex gap-1 overflow-x-auto">
              {stickers.map(icon => {
                const selected = style.stickers.includes(icon);
                return <button key={icon} type="button" aria-pressed={selected} disabled={!selected && style.stickers.length >= 3}
                  className="size-11 shrink-0 rounded-xl text-2xl aria-pressed:bg-soft aria-pressed:inset-ring-2 aria-pressed:inset-ring-action disabled:opacity-40"
                  onClick={() => setStyle({ ...style, stickers: selected ? style.stickers.filter(s => s !== icon) : [...style.stickers, icon] })}>{icon}</button>;
              })}
            </div>
            <div className="arena-row">
              {(["poll", "question", "quiz"] as const).map(k => <button type="button" key={k} aria-pressed={kind === k}
                className="arena-btn flex-1 aria-pressed:bg-action aria-pressed:text-white" onClick={() => setKind(kind === k ? "none" : k)}>
                {k === "quiz" ? (ta ? "வினாடி வினா" : "Quiz") : k === "poll" ? (ta ? "வாக்கெடுப்பு" : "Poll") : (ta ? "கேள்வி" : "Question")}
              </button>)}
            </div>
            {kind !== "none" && <label className="block">{ta ? "கேள்வியைக் கேளுங்கள்" : "Ask a question"}
              <input required className="arena-field" maxLength={120} value={prompt} onChange={e => setPrompt(e.target.value)} />
            </label>}
            {kind === "question" && <p className="text-muted">{ta ? "பதில்கள் தனிச் செய்திகளாக வரும்." : "Answers arrive in your private messages."}</p>}
            {(kind === "poll" || kind === "quiz") && <>
              {options.map((option, i) => <div key={i} className="flex items-center gap-1">
                <input required className="arena-field" maxLength={40} value={option} onChange={e => setOptions(options.map((v, j) => i === j ? e.target.value : v))}
                  placeholder={`${ta ? "விருப்பம்" : "Option"} ${i + 1}`} aria-label={`${ta ? "விருப்பம்" : "Option"} ${i + 1}`} />
                {i >= 2 && <button type="button" className="arena-btn" aria-label={ta ? "விருப்பத்தை நீக்கு" : "Remove option"}
                  onClick={() => { setAnswer(0); setOptions(options.filter((_, j) => i !== j)); }}><X size={16} /></button>}
              </div>)}
              {options.length < 4 && <button type="button" className="arena-btn" onClick={() => setOptions([...options, ""])}>{ta ? "விருப்பம் சேர்" : "Add option"}</button>}
              {kind === "quiz" && <label className="block">{ta ? "சரியான பதில்" : "Correct answer"}
                <select className="arena-field" value={answer} onChange={e=>setAnswer(+e.target.value)}>
                  {options.map((o,i)=><option key={i} value={i}>{i+1}. {o}</option>)}
                </select></label>}
              {!validOptions && options.every(o => o.trim()) && <p role="alert">{ta ? "வெவ்வேறு விருப்பங்களைத் தரவும்." : "Use different options."}</p>}
            </>}
            <label className="block">{ta ? "கவுண்டவுன் · உள்ளூர் நேரம்" : "Countdown · local time"}
              <input className="arena-field min-w-0" type="datetime-local" onChange={e=>{
                const date = new Date(e.target.value);
                setStyle({...style,countdown:Number.isFinite(+date) ? date.toISOString() : undefined});
              }}/></label>
            <label className="arena-row"><input type="checkbox" checked={highlight} onChange={e=>setHighlight(e.target.checked)}/>
              {ta ? "சிறப்புத் தொகுப்பில் சேர்" : "Keep in profile highlights"}</label>
          </fieldset>
          {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
          <button type="submit" disabled={!ready || busy || (!!preview && preview === badImage)}
            className="mt-3 min-h-11 w-full rounded-xl bg-action px-4 text-sm font-semibold text-white disabled:opacity-50">
            {busy ? (ta ? "பகிர்கிறது…" : "Sharing…") : (ta ? "ஸ்டோரி பகிர்" : "Share story")}
          </button>
        </form>}
    </div>
  </dialog>;
}
