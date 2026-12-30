"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, MessageCircle, RefreshCw, Send, SquarePen, X } from "lucide-react";
import { formatRelativeMinutes } from "@/lib/i18n";
import { useArena } from "../ArenaProvider";
import Link from "next/link";
import { upload } from "./community-client";
import { MEDIA_TYPES } from "@/lib/post-media";

interface Participant {
  id: string;
  name: string;
  initials: string;
}

interface Conversation {
  id: string;
  participantIds: string[];
  participants: Participant[];
  lastMessage: string;
  lastMessageAt: string;
}

interface MessageItem {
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
  "This person is not accepting messages.": "இவர் செய்திகளை ஏற்கவில்லை.",
  "This person only accepts messages from their followers.": "இவர் பின்தொடர்பவர்களிடமிருந்து மட்டுமே செய்திகளை ஏற்கிறார்.",
};

export function MessagesClient() {
  const { locale, currentUser, t, showToast } = useArena();
  const ta = locale === "ta";
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [file,setFile] = useState<File>();
  const [typing,setTyping] = useState(false);
  const typed = useRef(0);
  const pending = useRef(false);
  const [newOpen, setNewOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<SearchUser[]>([]);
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
    let fallback: ReturnType<typeof setInterval> | undefined;

    const sessionEnded = () => {
      if (!active) return;
      active = false;
      setMessages([]);
      setConversations([]);
      setActiveId(null);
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
      if (!activeId || document.hidden || fetchingActive || pending.current || !navigator.onLine) return;
      fetchingActive = true;
      try {
        const response = await fetch(`/api/messages/conversations/${encodeURIComponent(activeId)}`, { cache: "no-store" });
        if (response.status === 401) return sessionEnded();
        if ([403, 404].includes(response.status)) {
          if (active) {
            setMessages([]);
            setActiveId(null);
          }
          return;
        }
        if (!response.ok) return;
        const payload = (await response.json()) as { data?: MessageItem[]; typing?: boolean };
        const items = payload.data;
        if (active && !pending.current && Array.isArray(items)) {
          setTyping(!!payload.typing);
          setMessages((old) =>
            old.length === items.length && old.every((m, i) => m.id === items[i].id && m.read === items[i].read)
              ? old
              : items
          );
          // Reading a thread clears its unread badge; keep the shell counters in sync.
          window.dispatchEvent(new Event("arena:activity"));
        }
      } catch {
        // Keep the last loaded messages when a refresh fails.
      } finally {
        fetchingActive = false;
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
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    return () => {
      active = false;
      source?.close();
      if (fallback) clearInterval(fallback);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
    };
  }, [activeId, currentUser, needsSignIn]);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages]);

  useEffect(() => {
    if (!newOpen) return;
    const query = search.trim();
    if (query.length < 2) return;
    const timer = setTimeout(() => {
      void fetch(`/api/users/search?q=${encodeURIComponent(query)}`, { cache: "no-store" })
        .then(async (response) => {
          if (!response.ok) return;
          const payload = (await response.json()) as { data?: SearchUser[] };
          setResults(Array.isArray(payload.data) ? payload.data : []);
        })
        .catch(() => undefined);
    }, 350);
    return () => clearTimeout(timer);
  }, [search, newOpen]);

  const activeConversation = conversations.find((conversation) => conversation.id === activeId);
  const otherParticipant = activeConversation?.participants.find((participant) => participant.id !== currentUser?.id)
    ?? activeConversation?.participants[0];

  const openConversation = (id: string) => {
    setFile(undefined);
    setTyping(false);
    setActiveId(id);
    setMessages([]);
    setText("");
  };

  const handleSend = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = text.trim();
    if ((!value && !file) || !activeId || sending) return;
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
        body: file ? upload(file,{text:value}) : JSON.stringify({ text: value }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; error?: string; data?: MessageItem }
        | null;
      if (!response.ok || !payload?.ok || !payload.data) {
        throw new Error("send failed");
      }
      const saved = payload.data;
      setFile(undefined);
      setMessages((list) => list.map((message) => message.id === tempId ? saved : message));
      setConversations((list) => list.map((conversation) =>
        conversation.id === activeId
          ? { ...conversation, lastMessage: value.slice(0, 120), lastMessageAt: saved.createdAt }
          : conversation
      ));
    } catch {
      setMessages((list) => list.filter((message) => message.id !== tempId));
      setText(value);
      showToast({ title: t("common.tryAgain"), variant: "error" });
    } finally {
      pending.current=false;
      setSending(false);
    }
  };

  const startConversation = async (userId: string) => {
    try {
      const response = await fetch("/api/messages/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetId: userId }),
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
      setConversations((list) => list.some((item) => item.id === conversation.id) ? list : [conversation, ...list]);
      setNewOpen(false);
      setSearch("");
      setResults([]);
      openConversation(conversation.id);
    } catch {
      showToast({ title: t("common.tryAgain"), variant: "error" });
    }
  };

  return (
    <section className="flex min-h-[70dvh] flex-col" aria-labelledby="messages-title">
      {activeId ? (
        <>
          <header className="flex min-h-14 items-center gap-2 border-b border-[var(--border)] px-2">
            <button type="button" disabled={sending} onClick={() => setActiveId(null)} aria-label={ta ? "பின்செல்" : "Go back"} className="inline-flex h-11 w-11 items-center justify-center rounded-full">
              <ArrowLeft className="h-5 w-5" />
            </button>
            <span className="grid size-9 place-items-center rounded-full bg-action text-[10px] font-bold text-white">
              {otherParticipant?.initials ?? "AR"}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{otherParticipant?.name ?? (ta ? "உரையாடல்" : "Conversation")}</p>
              <p className="text-[11px] text-[var(--muted)]">{typing ? (ta?"தட்டச்சு செய்கிறார்…":"Typing…") : ta ? "செய்திகள்" : "Messages"}</p>
            </div>
          </header>

          <div ref={listRef} className="max-h-[58dvh] min-h-[40dvh] flex-1 space-y-2 overflow-y-auto px-3 py-3">
            {messages.length === 0 ? (
              <p className="py-10 text-center text-sm text-[var(--muted)]">
                {ta ? "இன்னும் செய்திகள் இல்லை. முதல் செய்தியை அனுப்புங்கள்." : "No messages yet. Say hello."}
              </p>
            ) : (
              messages.map((message) => {
                const mine = message.senderId === currentUser?.id;
                return (
                  <div key={message.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                    <div className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm wrap-anywhere ${mine ? "bg-linear-to-br from-indigo-600 to-violet-600 text-white" : "bg-soft"}`}>
                      {!mine && <p className="mb-0.5 text-[11px] font-semibold opacity-80">{message.senderName}</p>}
                      <p className="whitespace-pre-line break-words">{message.text}</p>
                      {message.postId && <Link className="block py-3 font-bold underline" href={`/${locale}/post/${message.postId}`}>{ta?"பதிவைப் பார்":"View shared post"} ↗</Link>}
                      {message.mediaUrl && (message.video ? <video src={message.mediaUrl} className="max-h-60" controls playsInline preload="none"/> :
                        // eslint-disable-next-line @next/next/no-img-element
                        <img className="max-h-60 rounded-lg" src={message.mediaUrl} alt={ta?"புகைப்படம்":"Shared photo"} loading="lazy"/>)}
                      {mine && message.read && <small>{ta?"பார்த்தார்":"Seen"} · </small>}
                      <time dateTime={message.createdAt} className={`mt-1 block text-[10px] ${mine ? "text-white/85" : "text-muted"}`}>
                        {formatRelativeMinutes(message.createdAt, locale)}
                      </time>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {file && <button className="min-h-11 truncate px-4 text-sm" onClick={()=>setFile(undefined)}>{file.name} ×</button>}
          <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-[var(--border)] px-3 py-2.5">
            <label className="relative grid size-11 shrink-0 place-items-center rounded-full bg-soft text-xl focus-within:ring-2">+
              <input type="file" accept={MEDIA_TYPES.join(",")} aria-label={ta?"படம் சேர்":"Attach media"} disabled={sending}
                className="absolute inset-0 w-full cursor-pointer opacity-0" onChange={e=>{setFile(e.target.files?.[0]);e.target.value="";}}/>
            </label>
            <input
              value={text}
              disabled={sending}
              onChange={(event) => {
                setText(event.target.value);
                if(Date.now()-typed.current>1800) {
                  typed.current=Date.now();
                  void fetch(`/api/messages/conversations/${activeId}`,{method:"PATCH"}).catch(()=>undefined);
                }
              }}
              maxLength={1000}
              aria-label={ta ? "செய்தி எழுது" : "Write a message"}
              placeholder={ta ? "செய்தி எழுது..." : "Write a message..."}
              className="h-11 min-w-0 flex-1 rounded-full border border-line bg-background px-4 text-sm focus:border-link"
            />
            <button type="submit" disabled={(!text.trim() && !file) || sending} aria-label={ta ? "அனுப்பு" : "Send"} className="grid size-11 place-items-center rounded-full bg-action text-white disabled:opacity-50">
              <Send className="h-5 w-5" />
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
                        {other?.initials ?? "AR"}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{other?.name ?? (ta ? "உரையாடல்" : "Conversation")}</span>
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
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[#17191B]/65" onMouseDown={() => setNewOpen(false)}>
          <div onMouseDown={(event) => event.stopPropagation()} className="max-h-[80dvh] w-full max-w-[470px] overflow-y-auto border-t border-[var(--border)] bg-[var(--surface)] px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
            <div className="mx-auto mb-3 h-1 w-10 bg-[var(--border)]" />
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">{ta ? "புதிய செய்தி" : "New message"}</h2>
              <button type="button" aria-label={t("common.close")} onClick={() => setNewOpen(false)} className="inline-flex h-11 w-11 items-center justify-center rounded-full">
                <X className="h-5 w-5" />
              </button>
            </div>
            <input
              autoFocus
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={ta ? "பெயரைத் தேடு..." : "Search by name..."}
              aria-label={ta ? "பயனரைத் தேடு" : "Search people"}
              className="mt-2 h-11 w-full rounded-full bg-soft px-4 text-sm"
            />
            <ul className="mt-2 divide-y divide-[var(--border)]">
              {results.map((user) => (
                <li key={user.id}>
                  <button type="button" onClick={() => void startConversation(user.id)} className="flex w-full items-center gap-3 py-2.5 text-left">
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
              {search.trim().length >= 2 && results.length === 0 && (
                <li className="py-6 text-center text-sm text-[var(--muted)]">
                  {ta ? "யாரும் கிடைக்கவில்லை." : "No people found."}
                </li>
              )}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
