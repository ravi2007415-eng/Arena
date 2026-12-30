"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Bell, BellOff, Check, Ellipsis, MessageCircle, Pin, PinOff, RefreshCw, Reply, Search, Send, SquarePen, X } from "lucide-react";
import { formatRelativeMinutes } from "@/lib/i18n";
import { useArena } from "../ArenaProvider";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { upload, useResource } from "./community-client";
import { Sheet } from "./Sheet";
import { VoiceNote } from "./VoiceNote";
import { LiveRoom } from "./LiveRoom";
import { MEDIA_TYPES } from "@/lib/post-media";
import { isMessageId, messagePreview, REACTIONS, type ThreadAction } from "@/lib/message-actions";

interface Participant {
  id: string;
  name: string;
  initials: string;
}

interface Conversation {
  groupName?: string;
  id: string;
  participantIds: string[];
  participants: Participant[];
  lastMessage: string;
  lastMessageAt: string;
  pinned: boolean;
  muted: boolean;
  unread: boolean;
  lastUnsent?: boolean;
}

interface MessageItem {
  voice?: boolean;
  mediaUrl?: string;
  video?: boolean;
  read?: boolean;
  postId?: string;
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  senderInitials: string;
  text: string;
  createdAt: string;
  editedAt?: string;
  unsent?: boolean;
  replyToId?: string;
  replyTo?: { id: string; senderName: string; text: string } | null;
  reactions?: { reaction: string; mine: boolean }[];
}

interface SearchUser {
  id: string;
  displayName: string;
  initials: string;
  role: string;
}

const TAMIL_CONVERSATION_ERRORS: Record<string, string> = {
  "Sign in to start a conversation.": "உரையாடலைத் தொடங்க உள்நுழையவும்.",
  "Choose another person.": "வேறொருவரைத் தேர்ந்தெடுக்கவும்.",
  "Person not found.": "நபர் கிடைக்கவில்லை.",
  "Messages unavailable.": "செய்திகள் கிடைக்கவில்லை.",
  "Original message unavailable.": "அசல் செய்தி கிடைக்கவில்லை.",
  "Message unavailable.": "செய்தி கிடைக்கவில்லை.",
  "You are sending messages too quickly.": "சிறிது நேரம் கழித்து முயலவும்.",
  "This person is not accepting messages.": "இவர் செய்திகளை ஏற்கவில்லை.",
  "This person only accepts messages from their followers.": "இவர் பின்தொடர்பவர்களிடமிருந்து மட்டுமே செய்திகளை ஏற்கிறார்.",
};

export function MessagesClient() {
  const { currentUser } = useArena();
  const requested = useSearchParams().get("conversation");
  const id = currentUser && isMessageId(requested) ? requested : null;
  return <Inbox key={`${currentUser?.id ?? "guest"}:${id ?? ""}`} activeId={id} />;
}

function closeThread() {
  window.history.replaceState(null, "", window.location.pathname);
}

function Inbox({ activeId }: { activeId: string | null }) {
  const { locale, currentUser, t, showToast } = useArena();
  const ta = locale === "ta";
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [threadInfo, setThreadInfo] = useState<Pick<Conversation, "id" | "participants" | "groupName" | "pinned" | "muted">>();
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [text, setText] = useState("");
  const [mode, setMode] = useState<{ id: string; type: "edit" | "reply" }>();
  const [editText, setEditText] = useState("");
  const [options, setOptions] = useState("");
  const [find, setFind] = useState(false);
  const [term, setTerm] = useState("");
  const [query, setQuery] = useState("");
  const [threadError, setThreadError] = useState(false);
  const [threadLoading, setThreadLoading] = useState(!!activeId);
  const composer = useRef<HTMLInputElement>(null);
  const refreshThread = useRef<() => void>(() => {});
  const [sending, setSending] = useState(false);
  const [file,setFile] = useState<File>();
  const [typing,setTyping] = useState(false);
  const typed = useRef(0);
  const pending = useRef(false);
  const [newOpen, setNewOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [members,setMembers]=useState<SearchUser[]>([]);
  const [groupName,setGroupName]=useState("");
  const [group,setGroup]=useState(false);
  const people = useResource<{ data: SearchUser[] }>(newOpen && search.trim().length >= 2
    ? `/api/users/search?q=${encodeURIComponent(search.trim())}` : "", 350);
  const results = people.data?.data ?? [];
  const listRef = useRef<HTMLDivElement | null>(null);

  const loadConversations = () => {
    setLoading(true);
    setLoadError(false);
    setNeedsSignIn(false);
    void fetch("/api/messages/conversations", { cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) {
          setNeedsSignIn(true);
          return;
        }
        if (!response.ok) throw new Error("Unable to load conversations");
        const payload = (await response.json()) as { data?: Conversation[] };
        setConversations(Array.isArray(payload.data) ? payload.data : []);
      })
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    let active = true;
    void fetch("/api/messages/conversations", { cache: "no-store" })
      .then(async (response) => {
        if (!active) return;
        if (response.status === 401) {
          setNeedsSignIn(true);
          return;
        }
        if (!response.ok) throw new Error("Unable to load conversations");
        const payload = (await response.json()) as { data?: Conversation[] };
        if (active) setConversations(Array.isArray(payload.data) ? payload.data : []);
      })
      .catch(() => { if (active) setLoadError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  // Realtime delivery over Server-Sent Events, with a slow polling fallback when
  // the stream cannot connect (for example behind a buffering proxy).
  useEffect(() => {
    if (!currentUser || needsSignIn) return;
    let active = true;
    let fetchingActive = false;
    let queued = false;
    let fallback: ReturnType<typeof setInterval> | undefined;

    const sessionEnded = () => {
      if (!active) return;
      active = false;
      setMessages([]);
      setConversations([]);
      if (activeId) closeThread();
      setNeedsSignIn(true);
    };
    const loadList = async () => {
      if (document.hidden || !navigator.onLine) return;
      try {
        const response = await fetch("/api/messages/conversations", { cache: "no-store" });
        if (response.status === 401) return sessionEnded();
        if (!active || !response.ok) return;
        const payload = (await response.json()) as { data?: Conversation[] };
        if (active && Array.isArray(payload.data)) {
          setConversations(payload.data);
          setLoadError(false);
          setNeedsSignIn(false);
        }
      } catch {
        // The next stream event or reconnect will retry.
      }
    };

    const loadActive = async () => {
      if (!active || !activeId || document.hidden || pending.current) return;
      if (fetchingActive) { queued = true; return; }
      fetchingActive = true;
      try {
        const path = `/api/messages/conversations/${encodeURIComponent(activeId)}`;
        const response = await fetch(query ? `${path}/search` : path, query
          ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ q: query }) }
          : { cache: "no-store" });
        if (response.status === 401) return sessionEnded();
        if ([403, 404].includes(response.status)) {
          if (active) {
            setMessages([]);
            closeThread();
          }
          return;
        }
        if (!response.ok) throw Error();
        const payload = (await response.json()) as { data?: MessageItem[]; typing?: boolean; conversation?: typeof threadInfo };
        const items = payload.data;
        if (active && !pending.current && !queued && Array.isArray(items)) {
          setThreadError(false);
          if (payload.conversation) setThreadInfo(payload.conversation);
          setTyping(!!payload.typing);
          setMessages(items);
          // Reading a thread clears its unread badge; keep the shell counters in sync.
          window.dispatchEvent(new Event("arena:activity"));
        }
      } catch {
        if (active) setThreadError(true);
      } finally {
        fetchingActive = false;
        if (active) setThreadLoading(false);
        if (queued) { queued = false; void loadActive(); }
      }
    };

    void loadActive();
    const source =
      typeof EventSource !== "undefined" && navigator.onLine
        ? new EventSource(`/api/messages/stream${activeId ? `?conversation=${encodeURIComponent(activeId)}` : ""}`)
        : null;

    const onOpen = () => {
      void loadList();
      void loadActive();
    };
    const onConversations = () => {
      void loadList();
      window.dispatchEvent(new Event("arena:activity"));
    };
    const onMessages = () => {
      void loadActive();
      window.dispatchEvent(new Event("arena:activity"));
    };
    const ensureFallback = () => {
      if (fallback) return;
      fallback = setInterval(() => {
        if (streamReady) return;
        void loadList();
        void loadActive();
      }, 6000);
    };

    let streamReady = false;
    if (source) {
      ensureFallback();
      source.addEventListener("ready", () => {
        streamReady = true;
        onOpen();
      });
      source.addEventListener("session-ended", sessionEnded);
      source.addEventListener("conversations", onConversations);
      source.addEventListener("messages", onMessages);
      source.onerror = () => {
        streamReady = false;
        // EventSource reconnects on its own; poll slowly until it is back.
        ensureFallback();
        window.dispatchEvent(new Event("arena:activity"));
      };
    } else {
      ensureFallback();
      void loadList();
    }

    const onVisible = () => {
      if (!document.hidden) {
        void loadList();
        void loadActive();
      }
    };
    const onOnline = () => {
      void loadList();
      void loadActive();
    };
    refreshThread.current = onOnline;
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    window.addEventListener("arena-refresh", onOnline);
    return () => {
      active = false;
      source?.close();
      if (fallback) clearInterval(fallback);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("arena-refresh", onOnline);
    };
  }, [activeId, currentUser, needsSignIn, query]);

  const latestId = messages.at(-1)?.id;
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [latestId]);

  const activeConversation = conversations.find((conversation) => conversation.id === activeId) ?? threadInfo;
  const otherParticipant = activeConversation?.participants.find((participant) => participant.id !== currentUser?.id)
    ?? activeConversation?.participants[0];
  const editing = mode?.type === "edit";
  const selected = messages.find(message => message.id === mode?.id && !message.unsent);
  const unavailable = ta ? "செய்தி கிடைக்கவில்லை" : "Message unavailable";
  const unsent = ta ? "செய்தி திரும்பப் பெறப்பட்டது" : "Message unsent";
  const pinLabel = activeConversation?.pinned ? (ta ? "பின்னை நீக்கு" : "Unpin conversation") : (ta ? "உரையாடலைப் பின் செய்" : "Pin conversation");
  const muteLabel = activeConversation?.muted ? (ta ? "அறிவிப்புகளை இயக்கு" : "Unmute notifications") : (ta ? "அறிவிப்புகளை முடக்கு" : "Mute notifications");
  const findLabel = ta ? "செய்திகளைத் தேடு" : "Search messages";
  const clearSearch = () => {
    setFind(false);
    setTerm("");
    if (query) {
      setThreadLoading(true);
      setMessages([]);
      setQuery("");
    }
  };

  const openConversation = (id: string) => {
    window.history.pushState(null, "", `?conversation=${encodeURIComponent(id)}`);
  };

  const perform = async (action: ThreadAction) => {
    if (!activeId || pending.current) return;
    pending.current = true;
    setSending(true);
    try {
      const response = await fetch(`/api/messages/conversations/${encodeURIComponent(activeId)}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(action),
      });
      if (!response.ok) throw Error((await response.json()).error);
      setOptions("");
      if (action.action === "edit" || (action.action === "unsend" && mode?.id === action.messageId)) setMode(undefined);
      if (action.action === "pin" || action.action === "mute") {
        const key = action.action === "pin" ? "pinned" : "muted";
        setConversations(list => list.map(item => item.id === activeId ? { ...item, [key]: action.value } : item));
        setThreadInfo(info => info && { ...info, [key]: action.value });
        showToast({ title: action.action === "pin" ? (action.value ? (ta ? "பின் செய்யப்பட்டது" : "Conversation pinned") : (ta ? "பின் நீக்கப்பட்டது" : "Conversation unpinned"))
          : (action.value ? (ta ? "அறிவிப்புகள் முடக்கப்பட்டன" : "Notifications muted") : (ta ? "அறிவிப்புகள் இயக்கப்பட்டன" : "Notifications unmuted")), variant: "success" });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      showToast({ title: (ta ? TAMIL_CONVERSATION_ERRORS[message] : message) || t("common.tryAgain"), variant: "error" });
    } finally {
      pending.current = false;
      setSending(false);
      refreshThread.current();
    }
  };

  const handleSend = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (editing) return perform({ action: "edit", messageId: mode.id, text: editText });
    const value = text.trim();
    if ((!value && !file) || !activeId || pending.current) return;
    const fields = { text: value, replyToId: mode?.id };
    pending.current=true;
    setText("");
    setSending(true);
    const tempId = `local-${Date.now()}`;
    const temp: MessageItem = {
      id: tempId,
      conversationId: activeId,
      senderId: currentUser?.id ?? "",
      senderName: currentUser ? currentUser.name.en : "You",
      senderInitials: currentUser?.avatarInitials ?? "AR",
      text: value,
      createdAt: new Date().toISOString(),
    };
    setMessages((list) => [...list, temp]);
    try {
      const response = await fetch(`/api/messages/conversations/${encodeURIComponent(activeId)}`, {
        method: "POST",
        headers: file ? undefined : { "Content-Type": "application/json" },
        body: file ? upload(file, fields) : JSON.stringify(fields),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string; data?: MessageItem }
        | null;
      if (!response.ok || !payload?.ok || !payload.data) {
        throw new Error(payload?.error ?? "");
      }
      const saved = payload.data;
      setFile(undefined);
      setMode(undefined);
      setOptions("");
      clearSearch();
      setMessages((list) => list.map((message) => message.id === tempId ? saved : message));
      setConversations((list) => list.map((conversation) =>
        conversation.id === activeId
          ? { ...conversation, lastMessage: messagePreview({ ...saved }), lastMessageAt: saved.createdAt, lastUnsent: false }
          : conversation
      ));
    } catch (error) {
      setMessages((list) => list.filter((message) => message.id !== tempId));
      setText(value);
      const message = error instanceof Error ? error.message : "";
      showToast({ title: (ta ? TAMIL_CONVERSATION_ERRORS[message] : message) || t("common.tryAgain"), variant: "error" });
    } finally {
      pending.current=false;
      setSending(false);
      refreshThread.current();
    }
  };

  const startConversation = async (userId: string) => {
    try {
      const response = await fetch("/api/messages/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(group ? {groupName,members:members.map(m=>m.id)} : {targetId:userId}),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string; data?: Conversation }
        | null;
      if (!response.ok || !payload?.ok || !payload.data) {
        const message = payload?.error ?? "";
        showToast({
          title: ta ? (TAMIL_CONVERSATION_ERRORS[message] ?? t("common.tryAgain")) : (message || t("common.tryAgain")),
          variant: "error",
        });
        return;
      }
      const conversation = payload.data;
      setGroup(false);setMembers([]);setGroupName("");
      setConversations((list) => list.some((item) => item.id === conversation.id) ? list : [conversation, ...list]);
      setNewOpen(false);
      setSearch("");
      openConversation(conversation.id);
    } catch {
      showToast({ title: t("common.tryAgain"), variant: "error" });
    }
  };

  return (
    <section className={`flex flex-col ${activeId ? "h-[calc(100dvh-7rem-env(safe-area-inset-bottom))] min-h-80 lg:h-dvh" : "min-h-[70dvh]"}`} aria-labelledby="messages-title">
      {activeId ? (
        <>
          <header className="flex min-h-14 items-center gap-1 border-b border-line px-1">
            <button type="button" disabled={sending} onClick={closeThread} aria-label={ta ? "பின்செல்" : "Go back"} className="inline-flex h-11 w-10 items-center justify-center rounded-full">
              <ArrowLeft className="h-5 w-5" />
            </button>
            <span className="grid size-9 place-items-center rounded-full bg-action text-[10px] font-bold text-white">
              {activeConversation?.groupName ? activeConversation.participants.length : otherParticipant?.initials ?? "AR"}
            </span>
            <div className="min-w-0 flex-1 pl-1">
              <h1 id="messages-title" className="truncate text-sm font-semibold">{activeConversation?.groupName || (otherParticipant ?
                <Link href={`/${locale}/u/${encodeURIComponent(otherParticipant.id)}`}>{otherParticipant.name}</Link>
                : (ta ? "உரையாடல்" : "Conversation"))}</h1>
              <p className="text-[11px] text-[var(--muted)]">{typing ? (ta?"தட்டச்சு செய்கிறார்…":"Typing…") : ta ? "செய்திகள்" : "Messages"}</p>
            </div>
            <button aria-label={findLabel} title={findLabel} aria-expanded={find} disabled={sending || !!mode}
              onClick={() => find ? clearSearch() : setFind(true)} className="grid size-10 place-items-center rounded-full hover:bg-soft">
              {find ? <X size={18} /> : <Search size={18} />}
            </button>
            <button aria-label={pinLabel} title={pinLabel} aria-pressed={!!activeConversation?.pinned} disabled={sending}
              onClick={() => void perform({ action: "pin", value: !activeConversation?.pinned })}
              className="grid size-10 place-items-center rounded-full hover:bg-soft aria-pressed:text-link">
              {activeConversation?.pinned ? <PinOff size={18} /> : <Pin size={18} />}
            </button>
            <button aria-label={muteLabel} title={muteLabel} aria-pressed={!!activeConversation?.muted} disabled={sending}
              onClick={() => void perform({ action: "mute", value: !activeConversation?.muted })}
              className="grid size-10 place-items-center rounded-full hover:bg-soft aria-pressed:text-link">
              {activeConversation?.muted ? <BellOff size={18} /> : <Bell size={18} />}
            </button>
          </header>
          {activeConversation?.groupName ? <details className="border-b border-line px-3 py-2 text-xs">
            <summary>{ta?"உறுப்பினர்கள்":"Members"} · {activeConversation.participants.length}</summary>
            <div className="arena-row">{activeConversation.participants.map(p=><Link key={p.id} className="py-2 text-link" href={`/${locale}/u/${p.id}`}>{p.name}</Link>)}</div>
          </details> : activeConversation && <LiveRoom key={activeId} id={activeId}/>}
          {find && <form className="flex items-center gap-2 px-3 pt-2" role="search" onSubmit={event => {
            event.preventDefault();
            if (mode || sending || !term.trim() || term.trim() === query) return;
            setMessages([]);
            setOptions("");
            setThreadLoading(true);
            setQuery(term.trim());
          }}>
            <input autoFocus type="search" value={term} maxLength={100} aria-label={findLabel} placeholder={findLabel}
              disabled={sending || !!mode} onChange={event => setTerm(event.target.value)}
              className="h-10 min-w-0 flex-1 rounded-full bg-soft px-4 text-sm" />
            <button className="min-h-10 px-2 text-sm font-semibold text-link" disabled={!term.trim() || sending || !!mode}>{ta ? "தேடு" : "Search"}</button>
          </form>}
          {threadError && <button className="min-h-11 text-sm text-link" onClick={() => refreshThread.current()}>
            {ta ? "ஏற்ற முடியவில்லை. மீண்டும் முயற்சிக்கவும்." : "Could not load. Please try again."}
          </button>}
          <div ref={listRef} className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-3">
            {threadLoading ? <p role="status" className="py-10 text-center text-sm text-muted">{ta ? "ஏற்றுகிறது…" : "Loading…"}</p> :
            messages.length === 0 ? (
              <p className="py-10 text-center text-sm text-[var(--muted)]">
                {threadError ? "" : query ? (ta ? "செய்திகள் எதுவும் கிடைக்கவில்லை." : "No matching messages.") :
                  ta ? "இன்னும் செய்திகள் இல்லை. முதல் செய்தியை அனுப்புங்கள்." : "No messages yet. Say hello."}
              </p>
            ) : (
              messages.map((message) => {
                const mine = message.senderId === currentUser?.id;
                const myReaction = message.reactions?.find(item => item.mine)?.reaction;
                const expanded = options === message.id;
                const choose = (type: "edit" | "reply") => {
                  setMode({ type, id: message.id });
                  if (type === "edit") setEditText(message.text);
                  setOptions("");
                  composer.current?.focus();
                };
                return (
                  <div key={message.id}>
                  <div className={`flex items-center ${mine ? "flex-row-reverse" : ""}`}>
                    <div className={`min-w-0 max-w-[80%] rounded-2xl px-4 py-2 text-sm wrap-anywhere ${message.unsent ? "border border-line text-muted italic" : mine ? "bg-linear-to-br from-indigo-600 to-violet-600 text-white" : "bg-soft"}`}>
                      {!mine && <p className="mb-0.5 text-[11px] font-semibold opacity-80">{message.senderName}</p>}
                      {message.replyToId && <blockquote className="mb-1 rounded border-l-2 border-current bg-black/10 px-2 py-1 text-xs">
                        <strong className="block truncate">{message.replyTo?.senderName}</strong>
                        <span className="line-clamp-2">{message.replyTo?.text ?? unavailable}</span>
                      </blockquote>}
                      <p className="whitespace-pre-line break-words">{message.unsent ? unsent : message.text}</p>
                      {message.postId && <Link className="block py-3 font-bold underline" href={`/${locale}/post/${encodeURIComponent(message.postId)}`}>{ta?"பதிவைப் பார்":"View shared post"} ↗</Link>}
                      {message.mediaUrl && (message.voice ? <audio src={message.mediaUrl} controls preload="metadata" className="max-w-full" aria-label={ta?"குரல் செய்தி":"Voice message"}/> : message.video ? <video src={message.mediaUrl} className="max-h-60" controls playsInline preload="none"/> :
                        // eslint-disable-next-line @next/next/no-img-element
                        <img className="max-h-60 rounded-lg" src={message.mediaUrl} alt={ta?"புகைப்படம்":"Shared photo"} loading="lazy"/>)}
                      <time dateTime={message.createdAt} className={`mt-1 block text-[10px] ${mine ? "text-white/85" : "text-muted"}`}>
                        {message.editedAt && (ta ? "திருத்தப்பட்டது · " : "Edited · ")}
                        {mine && message.read && (ta ? "பார்த்தார் · " : "Seen · ")}
                        {formatRelativeMinutes(message.createdAt, locale)}
                      </time>
                      {!!message.reactions?.length && <div className="mt-1 flex flex-wrap gap-1">
                        {message.reactions.map((item,i) => <span key={i} className="rounded-full bg-white px-1 text-sm text-black"
                          title={item.mine ? (ta ? "நீங்கள்" : "You") : activeConversation?.groupName ? (ta ? "உறுப்பினர்" : "Member") : otherParticipant?.name}>{item.reaction}</span>)}
                      </div>}
                    </div>
                    {!message.unsent && !message.id.startsWith("local-") && <button aria-label={ta ? "செய்தி விருப்பங்கள்" : "Message actions"}
                      disabled={sending} aria-expanded={expanded} className="grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-soft"
                      onClick={event => {
                        setOptions(expanded ? "" : message.id);
                        const row = event.currentTarget.parentElement?.parentElement;
                        if (!expanded) requestAnimationFrame(() => row?.scrollIntoView({ block: "nearest" }));
                      }}><Ellipsis size={18} /></button>}
                  </div>
                  {expanded && !message.unsent && <div className={`mt-1 w-fit max-w-full rounded-xl border border-line bg-background p-1 ${mine ? "ml-auto" : ""}`}
                    onKeyDown={event => { if (event.key === "Escape") setOptions(""); }}>
                    <div className="flex flex-wrap">{REACTIONS.map(emoji => <button key={emoji} disabled={sending}
                      className="grid size-10 place-items-center rounded-full text-lg hover:bg-soft aria-pressed:bg-soft aria-pressed:ring-1"
                      aria-pressed={myReaction === emoji} onClick={() => void perform({ action: "react", messageId: message.id, reaction: myReaction === emoji ? null : emoji })}>
                      {emoji}
                    </button>)}</div>
                    <div className="flex flex-wrap items-center justify-around border-t border-line text-xs font-semibold">
                      <button className="flex min-h-10 items-center gap-1 px-2" disabled={sending} onClick={() => choose("reply")}><Reply size={14} />{ta ? "பதில்" : "Reply"}</button>
                      {mine && <>
                        <button className="min-h-10 px-2" disabled={sending} onClick={() => choose("edit")}>{ta ? "திருத்து" : "Edit"}</button>
                        <button className="min-h-10 px-2 text-rose-600" disabled={sending} onClick={() => {
                          if (window.confirm(ta ? "அனைவருக்கும் இந்தச் செய்தியை நீக்கவா?" : "Unsend this message for everyone?"))
                            void perform({ action: "unsend", messageId: message.id });
                        }}>{ta ? "திரும்பப் பெறு" : "Unsend"}</button>
                      </>}
                    </div>
                  </div>}
                  </div>
                );
              })
            )}
          </div>

          {mode && <div className="flex items-center gap-2 border-t border-line bg-soft pl-4 text-xs">
            <div className="min-w-0 flex-1 py-2">
              <strong>{editing ? (ta ? "செய்தியைத் திருத்து" : "Editing message") : (ta ? "பதில்" : "Replying to")} {editing ? "" : selected?.senderName}</strong>
              <p className="truncate">{selected ? messagePreview({ ...selected }) : unavailable}</p>
            </div>
            <button className="grid size-11 shrink-0 place-items-center" aria-label={t("common.close")} disabled={sending} onClick={() => setMode(undefined)}><X size={18} /></button>
          </div>}
          {!editing && file && <button className="min-h-11 truncate px-4 text-sm" disabled={sending} onClick={()=>setFile(undefined)}>{file.name} ×</button>}
          <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-[var(--border)] px-3 py-2.5">
            {!editing&&!file&&!sending&&<VoiceNote key={activeId} attach={setFile}/>}
            {!editing && <label className="relative grid size-11 shrink-0 place-items-center rounded-full bg-soft text-xl focus-within:ring-2">+
              <input type="file" accept={MEDIA_TYPES.join(",")} aria-label={ta?"படம் சேர்":"Attach media"} disabled={sending}
                className="absolute inset-0 w-full cursor-pointer opacity-0" onChange={e=>{setFile(e.target.files?.[0]);e.target.value="";}}/>
            </label>}
            <input
              ref={composer}
              value={editing ? editText : text}
              disabled={sending}
              onKeyDown={event => { if (event.key === "Escape") setMode(undefined); }}
              onChange={(event) => {
                if (editing) return setEditText(event.target.value);
                setText(event.target.value);
                if(Date.now()-typed.current>1800) {
                  typed.current=Date.now();
                  void fetch(`/api/messages/conversations/${activeId}`, {
                    method: "PATCH", headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action: "typing" }),
                  }).catch(() => undefined);
                }
              }}
              maxLength={1000}
              aria-label={ta ? "செய்தி எழுது" : "Write a message"}
              placeholder={ta ? "செய்தி எழுது..." : "Write a message..."}
              className="h-11 min-w-0 flex-1 rounded-full border border-line bg-background px-4 text-sm focus:border-link"
            />
            <button type="submit" disabled={sending || (!!mode && !selected) || (editing ? !editText.trim() : (!text.trim() && !file))}
              aria-label={editing ? (ta ? "சேமி" : "Save changes") : ta ? "அனுப்பு" : "Send"} className="grid size-11 place-items-center rounded-full bg-action text-white disabled:opacity-50">
              {editing ? <Check size={20} /> : <Send className="h-5 w-5" />}
            </button>
          </form>
        </>
      ) : (
        <>
          <header className="flex min-h-14 items-center justify-between gap-2 px-3">
            <h1 id="messages-title" className="text-xl font-semibold">{ta ? "செய்திகள்" : "Messages"}</h1>
            <button type="button" onClick={() => setNewOpen(true)} aria-label={ta ? "புதிய செய்தி" : "New message"} className="inline-flex h-11 w-11 items-center justify-center rounded-full">
              <SquarePen className="h-5 w-5" />
            </button>
          </header>

          {loading ? (
            <div className="space-y-1 px-3" aria-label={ta ? "ஏற்றுகிறது" : "Loading"}>
              {[0, 1, 2, 3].map((row) => (
                <div key={row} className="flex animate-pulse items-center gap-3 py-2.5">
                  <div className="h-12 w-12 rounded-full bg-[var(--surface-elevated)]" />
                  <div className="space-y-2">
                    <div className="h-3 w-32 rounded bg-[var(--surface-elevated)]" />
                    <div className="h-2.5 w-44 rounded bg-[var(--surface-elevated)]" />
                  </div>
                </div>
              ))}
            </div>
          ) : needsSignIn ? (
            <div className="flex min-h-[45vh] flex-col items-center justify-center px-5 text-center">
              <MessageCircle className="h-7 w-7 text-[var(--muted)]" strokeWidth={1.6} />
              <p className="mt-4 max-w-xs text-sm text-[var(--muted)]">
                {ta ? "செய்திகளைப் பார்க்க உள்நுழையவும்." : "Sign in to see your messages."}
              </p>
            </div>
          ) : loadError ? (
            <div className="flex min-h-[45vh] flex-col items-center justify-center px-5 text-center">
              <MessageCircle className="h-7 w-7 text-[var(--muted)]" strokeWidth={1.6} />
              <p className="mt-4 max-w-xs text-sm text-[var(--muted)]">
                {ta ? "ஏற்ற முடியவில்லை. மீண்டும் முயற்சிக்கவும்." : "Could not load. Please try again."}
              </p>
              <button type="button" onClick={loadConversations} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border)] px-4 text-sm font-semibold">
                <RefreshCw className="h-4 w-4" />
                {ta ? "மீண்டும் முயற்சி" : "Try again"}
              </button>
            </div>
          ) : conversations.length === 0 ? (
            <div className="flex min-h-[45vh] flex-col items-center justify-center px-5 text-center">
              <MessageCircle className="h-7 w-7 text-[var(--muted)]" strokeWidth={1.6} />
              <p className="mt-4 max-w-xs text-sm text-[var(--muted)]">
                {ta ? "இன்னும் உரையாடல்கள் இல்லை." : "No conversations yet."}
              </p>
              <button type="button" onClick={() => setNewOpen(true)} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg bg-action px-4 text-sm font-semibold text-white">
                <SquarePen className="h-4 w-4" />
                {ta ? "புதிய செய்தி" : "New message"}
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border)]">
              {conversations.map((conversation) => {
                const other = conversation.participants.find((participant) => participant.id !== currentUser?.id)
                  ?? conversation.participants[0];
                return (
                  <li key={conversation.id}>
                    <button type="button" onClick={() => openConversation(conversation.id)} className="flex w-full items-center gap-3 px-3 py-2.5 text-left">
                      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-action text-xs font-bold text-white">
                        {conversation.groupName ? conversation.participants.length : other?.initials ?? "AR"}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{conversation.groupName || other?.name || (ta ? "உரையாடல்" : "Conversation")}</span>
                        <span className="block truncate text-xs text-[var(--muted)]">
                          {conversation.lastMessage || (ta ? "செய்தி இல்லை" : "No messages yet")}
                        </span>
                      </span>
                      <time dateTime={conversation.lastMessageAt} className="shrink-0 text-[11px] text-[var(--muted)]">
                        {conversation.lastMessageAt ? formatRelativeMinutes(conversation.lastMessageAt, locale) : ""}
                      </time>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {newOpen && (
        <Sheet title={ta ? "புதிய செய்தி" : "New message"} close={() => {setNewOpen(false);setGroup(false);setMembers([]);setGroupName("");}}>
          <div className="px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
            <div className="mx-auto mb-3 h-1 w-10 bg-[var(--border)]" />
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">{ta ? "புதிய செய்தி" : "New message"}</h2>
              <button type="button" aria-label={t("common.close")} onClick={() => {setNewOpen(false);setGroup(false);setMembers([]);setGroupName("");}} className="inline-flex h-11 w-11 items-center justify-center rounded-full">
                <X className="h-5 w-5" />
              </button>
            </div>
            <label className="arena-row py-2"><input type="checkbox" checked={group} onChange={e=>setGroup(e.target.checked)}/>
              {ta?"குழு உரையாடல்":"Group chat"}</label>
            {group&&<div className="space-y-2">
              <input className="arena-field" value={groupName} maxLength={60} onChange={e=>setGroupName(e.target.value)}
                aria-label={ta?"குழு பெயர்":"Group name"} placeholder={ta?"குழு பெயர்":"Group name"}/>
              <div className="arena-row">{members.map(m=><button key={m.id} className="arena-btn" onClick={()=>setMembers(members.filter(x=>x.id!==m.id))}>{m.displayName} ×</button>)}</div>
              <button className="arena-btn bg-action text-white" disabled={!groupName.trim()||members.length<2} onClick={()=>void startConversation("")}>
                {ta?"குழு உருவாக்கு":"Create group"} · {members.length}/9</button>
              <p className="text-xs text-muted">{ta?"2–9 பேரைத் தேர்ந்தெடுக்கவும்":"Select 2–9 people"}</p>
            </div>}
            <input
              autoFocus
              value={search}
              maxLength={64}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={ta ? "பெயரைத் தேடு..." : "Search by name..."}
              aria-label={ta ? "பயனரைத் தேடு" : "Search people"}
              className="mt-2 h-11 w-full rounded-full bg-soft px-4 text-sm"
            />
            <ul className="mt-2 divide-y divide-[var(--border)]">
              {results.map((user) => (
                <li key={user.id}>
                  <button type="button" disabled={group&&(members.length>=9||members.some(m=>m.id===user.id))}
                    onClick={() => {if(group){setMembers([...members,user]);setSearch("");}else void startConversation(user.id);}} className="flex w-full items-center gap-3 py-2.5 text-left disabled:opacity-40">
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-action text-[10px] font-bold text-white">
                      {user.initials}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{user.displayName}</span>
                      <span className="block text-xs capitalize text-[var(--muted)]">{user.role.replaceAll("_", " ")}</span>
                    </span>
                  </button>
                </li>
              ))}
              {people.error ? <li><button type="button" className="arena-btn mt-3" onClick={people.refresh}>{t("common.tryAgain")}</button></li>
                : people.loading ? <li role="status" className="py-4 text-sm text-muted">{ta ? "தேடுகிறது…" : "Searching…"}</li>
                : search.trim().length >= 2 && results.length === 0 && (
                <li className="py-6 text-center text-sm text-[var(--muted)]">
                  {ta ? "யாரும் கிடைக்கவில்லை." : "No people found."}
                </li>
              )}
            </ul>
          </div>
        </Sheet>
      )}
    </section>
  );
}
