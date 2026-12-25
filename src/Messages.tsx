import {
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  useMemo,
  Fragment,
} from "react";
import {
  ArrowLeft,
  ArrowDown,
  Check,
  CheckCheck,
  ChevronRight,
  ClipboardList,
  Mail,
  MessageCircle,
  MessagesSquare,
  MoreHorizontal,
  Reply,
  Search,
  Send,
  Smile,
  SmilePlus,
  SquarePen,
  X,
} from "lucide-react";
import type { Message, Job } from "../shared/domain.ts";
import { local, time, plus, reactions } from "../shared/domain.ts";
import { Avatar, useApp, dateText } from "./ui.tsx";
import { Spinner, usePopup } from "./controls.tsx";

const emojiList = [
  ...reactions,
  "🙂",
  "😊",
  "👋",
  "🙌",
  "💯",
  "🤝",
  "🛠️",
  "📍",
  "📅",
  "🚐",
  "⏱️",
  "📷",
  "🔧",
  "💡",
  "👌",
  "🎉",
];
const threadParam = () =>
  new URL(location.href).searchParams.get("thread") ?? "";
const mobile = () => window.matchMedia("(max-width: 760px)");
type Draft = { text: string; replyTo?: string };
type Thread = {
  job: Job;
  name: string;
  items: Message[];
  unread: number;
  estimate?: string;
};
const subject = ({ job, estimate }: Thread) =>
  [job.number, job.service, estimate].filter(Boolean).join(" · ");
function dayText(day: string, today: string) {
  return day === today
    ? "Today"
    : day === plus(today, -1)
      ? "Yesterday"
      : dateText(day) +
        (day.slice(0, 4) !== today.slice(0, 4) ? ", " + day.slice(0, 4) : "");
}

function EmojiMenu({
  selected,
  compose = false,
  onChoose,
}: {
  selected?: string;
  compose?: boolean;
  onChoose: (emoji: string) => void;
}) {
  const { anchor, panel, open, close, setOpen, layer, id } = usePopup(306);
  const title = compose ? "Insert emoji" : "React to message";
  useLayoutEffect(() => {
    if (open)
      panel.current
        ?.querySelector<HTMLButtonElement>("button")
        ?.focus({ preventScroll: true });
  }, [open]);
  return (
    <>
      <button
        ref={anchor}
        type="button"
        className="chat-icon"
        title={title}
        aria-label={title}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-haspopup="dialog"
        onClick={() => (open ? close() : setOpen(true))}
      >
        {compose ? <Smile /> : <SmilePlus />}
      </button>
      {layer(
        <div
          className="field-popup emoji-menu"
          id={id}
          ref={panel}
          role="dialog"
          aria-label={title}
          onKeyDown={(e) => {
            const buttons = Array.from(
              panel.current!.querySelectorAll("button"),
            );
            const index = buttons.indexOf(
              document.activeElement as HTMLButtonElement,
            );
            const direction = (
              {
                ArrowLeft: -1,
                ArrowRight: 1,
                ArrowDown: 8,
                ArrowUp: -8,
              } as Record<string, number>
            )[e.key];
            if (direction) {
              e.preventDefault();
              buttons[
                (index + buttons.length + direction) % buttons.length
              ].focus();
            }
            if (
              e.key === "Tab" &&
              index === (e.shiftKey ? 0 : buttons.length - 1)
            ) {
              e.preventDefault();
              close();
            }
          }}
        >
          {(compose ? emojiList : reactions).map((emoji) => (
            <button
              type="button"
              key={emoji}
              aria-pressed={compose ? undefined : emoji === selected}
              aria-label={
                (compose
                  ? "Insert "
                  : selected === emoji
                    ? "Remove reaction "
                    : "React with ") + emoji
              }
              onClick={() => {
                close();
                onChoose(emoji === selected ? "" : emoji);
              }}
            >
              {emoji}
            </button>
          ))}
        </div>,
      )}
    </>
  );
}

function Delivery({ item }: { item: Message }) {
  const { act, busy } = useApp();
  const { anchor, panel, open, close, setOpen, layer, id } = usePopup(200);
  const failed = item.status === "Failed";
  return (
    <>
      <button
        ref={anchor}
        className="chat-icon"
        aria-label="Delivery options"
        title="Delivery options"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => (open ? close() : setOpen(true))}
      >
        <MoreHorizontal />
      </button>
      {layer(
        <div ref={panel} id={id} className="field-popup delivery-menu">
          <small>Local delivery simulator</small>
          <button
            autoFocus
            disabled={busy}
            onClick={() => {
              close();
              act(failed ? "retry" : "failMessage", { id: item.id });
            }}
          >
            {failed ? "Retry delivery" : "Simulate failure"}
          </button>
        </div>,
      )}
    </>
  );
}

function Bubble({
  item,
  sent,
  quoted,
  onReply,
}: {
  item: Message;
  sent: string;
  quoted?: Message;
  onReply: () => void;
}) {
  const { s, u, act, busy } = useApp();
  const own = item.sender?.id === u.id;
  const selected = item.reactions?.find((r) => r.user === u.id)?.emoji;
  const react = (emoji: string) =>
    act("react", { job: item.job, id: item.id, emoji });
  const who =
    quoted?.sender?.id === u.id
      ? "You"
      : quoted?.sender?.name || "Service update";
  const receipt = item.seenAt ? "Read" : "Sent";
  return (
    <div
      className={
        "chat-entry" +
        (own ? " from-me" : "") +
        (!item.sender ? " update-entry" : "")
      }
      id={"message-" + item.id}
    >
      <div className="bubble-column">
        <div className="chat-bubble">
          {!item.sender ? (
            <div className="update-title">
              <Mail />
              {item.channel} update
              <span
                className={item.status === "Failed" ? "delivery-failed" : ""}
              >
                {item.status}
              </span>
              {s.mode !== "standard" &&
                u.role !== "Customer" &&
                item.attempts < 3 && <Delivery item={item} />}
            </div>
          ) : (
            !own && <b className="sender-name">{item.sender.name}</b>
          )}
          {quoted && (
            <button
              className="quoted"
              onClick={() => {
                const original = document.getElementById(
                  "message-" + quoted.id,
                );
                if (!original) return;
                original.scrollIntoView({ block: "center" });
                original.classList.add("referenced");
                setTimeout(() => original.classList.remove("referenced"), 1400);
              }}
            >
              <b>{who}</b>
              <span>{quoted.text}</span>
            </button>
          )}
          <p dir="auto">{item.text}</p>
          <div className="sent-time">
            <time dateTime={item.at}>{sent}</time>
            {own && (
              <span role="img" aria-label={receipt} title={receipt}>
                {item.seenAt ? <CheckCheck /> : <Check />}
              </span>
            )}
          </div>
        </div>
        {!!item.reactions?.length && (
          <div className="reaction-summary">
            {[...new Set(item.reactions.map((r) => r.emoji))].map((emoji) => {
              const count = item.reactions!.filter(
                (r) => r.emoji === emoji,
              ).length;
              return (
                <button
                  key={emoji}
                  disabled={busy}
                  aria-pressed={emoji === selected}
                  title={
                    emoji === selected ? "Remove reaction" : "Add this reaction"
                  }
                  aria-label={
                    emoji +
                    " · " +
                    count +
                    " " +
                    (count === 1 ? "reaction" : "reactions")
                  }
                  onClick={() => react(selected === emoji ? "" : emoji)}
                >
                  {emoji}
                  {count > 1 && <span>{count}</span>}
                </button>
              );
            })}
          </div>
        )}
      </div>
      <div className="chat-actions">
        <EmojiMenu selected={selected} onChoose={react} />
        <button
          className="chat-icon"
          onClick={onReply}
          title="Reply"
          aria-label="Reply to message"
        >
          <Reply />
        </button>
      </div>
    </div>
  );
}

function Conversation({
  thread,
  draft,
  update,
  back,
  active,
}: {
  active: boolean;
  thread: Thread;
  draft: Draft;
  update: (next: Draft) => void;
  back: () => void;
}) {
  const { u, c, today, open, act, busy } = useApp();
  const timestamps = useMemo(
    () =>
      new Map(thread.items.map((item) => [item.id, local(item.at, c.zone)])),
    [thread.items, c.zone],
  );
  const { job, name, items } = thread;
  const composer = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const [away, setAway] = useState(false);
  const attemptedRevision = useRef<number>(-1);
  useEffect(() => {
    if (
      !active ||
      !thread.unread ||
      busy ||
      away ||
      attemptedRevision.current === c.rev
    )
      return;
    const timer = setTimeout(() => {
      if (!follow.current || document.hidden) return;
      attemptedRevision.current = c.rev;
      act("read", { job: job.id });
    }, 450);
    return () => clearTimeout(timer);
  }, [active, thread.unread, busy, away, c.rev, job.id]);
  const [sending, setSending] = useState(false);
  const byId = useMemo(() => new Map(items.map((m) => [m.id, m])), [items]);
  const quoted = byId.get(draft.replyTo || "");
  function bottom() {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
    follow.current = true;
    setAway(false);
  }
  const latest = items.at(-1);
  useLayoutEffect(() => {
    if (follow.current || latest?.sender?.id === u.id) bottom();
  }, [latest?.id]);
  useLayoutEffect(() => {
    if (follow.current) bottom();
  }, [latest?.reactions?.length]);
  useLayoutEffect(() => {
    const el = composer.current!;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 130) + "px";
    if (follow.current) bottom();
  }, [draft.text, draft.replyTo]);
  async function send() {
    const text = draft.text.trim();
    if (!text || sending || busy) return;
    setSending(true);
    const result = await act("sendMessage", {
      job: job.id,
      text,
      replyTo: draft.replyTo,
    });
    if (result) {
      update({ text: "" });
      follow.current = true;
    }
    setSending(false);
    composer.current?.focus({ preventScroll: true });
  }
  function addEmoji(emoji: string) {
    const el = composer.current!;
    const start = el.selectionStart,
      end = el.selectionEnd;
    const text = draft.text.slice(0, start) + emoji + draft.text.slice(end);
    if (text.length > 2000) return;
    update({ ...draft, text });
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + emoji.length, start + emoji.length);
    });
  }
  let lastDay = "";
  return (
    <div className="conversation">
      <div className="chat-heading">
        <button
          className="chat-icon back-inbox"
          aria-label="All conversations"
          onClick={back}
        >
          <ArrowLeft />
        </button>
        <Avatar name={name} />
        <div className="chat-person">
          <h2>{name}</h2>
          <small>{subject(thread)}</small>
        </div>
        <button
          className="open-work"
          aria-label="View job"
          onClick={() => open(job)}
        >
          <ClipboardList />
          <span>View job</span>
          <ChevronRight />
        </button>
      </div>
      <div className="chat-wall">
        <div
          className="chat-log"
          role="log"
          aria-label="Conversation"
          ref={log}
          onScroll={(e) => {
            const el = e.currentTarget;
            follow.current =
              el.scrollHeight - el.scrollTop - el.clientHeight < 70;
            setAway(!follow.current);
          }}
        >
          {!items.length && (
            <div className="chat-empty">
              <MessagesSquare />
              <h3>Start a conversation</h3>
              <p>
                Send a message about {job.service.toLowerCase()} to {name}.
              </p>
            </div>
          )}
          {items.map((item) => {
            const { day, minute } = timestamps.get(item.id)!;
            const newDay = day !== lastDay;
            lastDay = day;
            return (
              <Fragment key={item.id}>
                {newDay && (
                  <div className="chat-date">
                    <span>{dayText(day, today)}</span>
                  </div>
                )}
                <Bubble
                  item={item}
                  sent={time(minute)}
                  quoted={byId.get(item.replyTo || "")}
                  onReply={() => {
                    update({ ...draft, replyTo: item.id });
                    composer.current?.focus({ preventScroll: true });
                  }}
                />
              </Fragment>
            );
          })}
        </div>
        {away && (
          <button
            className="chat-jump"
            aria-label="Jump to latest message"
            onClick={bottom}
          >
            <ArrowDown />
          </button>
        )}
      </div>
      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        {quoted && (
          <div className="reply-bar">
            <Reply />
            <div>
              <b>
                Replying to{" "}
                {quoted.sender?.id === u.id
                  ? "yourself"
                  : quoted.sender?.name || "service update"}
              </b>
              <span>{quoted.text}</span>
            </div>
            <button
              type="button"
              className="chat-icon"
              aria-label="Cancel reply"
              onClick={() => update({ text: draft.text })}
            >
              <X />
            </button>
          </div>
        )}
        <div className="write-line">
          <EmojiMenu compose onChoose={addEmoji} />
          <textarea
            ref={composer}
            aria-label="Message"
            value={draft.text}
            maxLength={2000}
            readOnly={sending}
            rows={1}
            placeholder="Type a message…"
            onChange={(e) => update({ ...draft, text: e.target.value })}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                send();
              }
              if (e.key === "Escape" && quoted) update({ text: draft.text });
            }}
          />
          {draft.text.length > 1800 && (
            <small>{2000 - draft.text.length}</small>
          )}
          <button
            className="primary send-chat"
            aria-label="Send message"
            disabled={busy || sending || !draft.text.trim()}
          >
            {sending ? <Spinner small label="Sending" /> : <Send />}
          </button>
        </div>
      </form>
    </div>
  );
}

export function Messages() {
  const { s, c, u, today, busy, act, modal } = useApp();

  const threads = useMemo(() => {
    const grouped = new Map<string, Message[]>();
    const customers = new Map(c.customers.map((k) => [k.id, k.name]));
    for (const message of c.messages) {
      if (!grouped.has(message.job)) grouped.set(message.job, []);
      grouped.get(message.job)!.push(message);
    }
    const rows: Thread[] = c.jobs.map((job) => {
      const items = (grouped.get(job.id) || []).sort((a, b) =>
        a.at.localeCompare(b.at),
      );
      return {
        job,
        name:
          u.role === "Customer"
            ? c.name
            : customers.get(job.customer) || "Customer",
        estimate: job.quotes.at(-1)?.number,
        items,
        unread: items.filter((m) => !m.read.includes(u.id)).length,
      };
    });
    const rank = (row: Thread) =>
      row.items.some((m) => m.sender) ? 2 : row.items.length ? 1 : 0;
    return rows.sort(
      (a, b) =>
        rank(b) - rank(a) ||
        (b.items.at(-1)?.at || b.job.created).localeCompare(
          a.items.at(-1)?.at || a.job.created,
        ),
    );
  }, [c, u]);
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState("All"),
    [creating, create] = useState(false);
  const [narrow, setNarrow] = useState(() => mobile().matches);
  const [selected, select] = useState(
    () => threadParam() || (!mobile().matches ? threads[0]?.job.id : ""),
  );
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const search = useRef<HTMLInputElement>(null);
  const [visible, setVisible] = useState(!document.hidden);
  const selectedRow = threads.find((row) => row.job.id === selected);
  const current = selectedRow || (!narrow ? threads[0] : undefined);
  const unread = threads.filter((t) => t.unread > 0).length;
  const showing = !!current && (!narrow || !creating);
  const term = query.toLowerCase().trim();
  const rows = threads.filter((t) => {
    if (!creating) {
      if (!t.items.length && t.job.id !== selected && !drafts[t.job.id]?.text)
        return false;
      if (filter === "Unread" && !t.unread) return false;
      if (filter === "Updates" && !t.items.some((m) => !m.sender)) return false;
    }
    return (
      !term ||
      [t.name, subject(t)].some((text) => text.toLowerCase().includes(term)) ||
      t.job.quotes.some((q) => q.number.toLowerCase().includes(term)) ||
      t.items.some((m) => m.text.toLowerCase().includes(term))
    );
  });
  function choose(id: string) {
    select(id);
    if (creating) {
      setQuery("");
      create(false);
      setFilter("All");
    }
    const next = new URL(location.href);
    if (id) next.searchParams.set("thread", id);
    else next.searchParams.delete("thread");
    history.replaceState({}, "", next);
  }
  useEffect(() => {
    const media = mobile();
    const resize = () => setNarrow(media.matches);
    const visibility = () => setVisible(!document.hidden);
    const navigate = () => select(threadParam());
    media.addEventListener("change", resize);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("popstate", navigate);
    return () => {
      media.removeEventListener("change", resize);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("popstate", navigate);
    };
  }, []);

  return (
    <div className={"inbox" + (showing ? " thread-open" : "")}>
      <section className="inbox-list" aria-label="Conversations">
        <div className="inbox-controls">
          <div className="inbox-title">
            <h1>{creating ? "New message" : "Messages"}</h1>
            {!creating && (
              <button
                className="chat-icon"
                aria-label="Mark all read"
                title="Mark all read"
                disabled={busy || !unread}
                onClick={() => act("read")}
              >
                <CheckCheck />
              </button>
            )}
            <button
              className="chat-icon new-chat"
              aria-label={creating ? "Cancel new message" : "New message"}
              title={creating ? "Cancel" : "New message"}
              onClick={() => {
                create(!creating);
                setQuery("");
                search.current?.focus();
              }}
            >
              {creating ? <X /> : <SquarePen />}
            </button>
          </div>
          <div className="thread-search">
            <Search />
            <input
              aria-label="Search conversations"
              ref={search}
              placeholder={
                creating
                  ? "Find a customer, job or estimate"
                  : "Search conversations"
              }
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button
                className="chat-icon"
                aria-label="Clear search"
                onClick={() => setQuery("")}
              >
                <X />
              </button>
            )}
          </div>
          {creating ? (
            <small>
              Select a job to message{" "}
              {u.role === "Customer" ? "your service team" : "the customer"}.
            </small>
          ) : (
            <div className="thread-filters">
              {["All", "Unread", "Updates"].map((label) => (
                <button
                  key={label}
                  aria-pressed={filter === label}
                  onClick={() => setFilter(label)}
                >
                  {label}
                  {label === "Unread" && !!unread && <span>{unread}</span>}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="thread-list">
          {rows.map((t) => {
            const last = t.items.at(-1);
            const at = local(last?.at || t.job.created, c.zone);
            const draft = drafts[t.job.id]?.text;
            return (
              <button
                className="thread-row"
                key={t.job.id}
                aria-current={
                  !creating && t.job.id === current?.job.id ? "true" : undefined
                }
                onClick={() => choose(t.job.id)}
              >
                <Avatar name={t.name} />
                <span className="thread-main">
                  <span className="thread-name">
                    <b>{t.name}</b>
                    <small>
                      {at.day === today
                        ? time(at.minute)
                        : dayText(at.day, today)}
                    </small>
                  </span>
                  <small className="thread-topic">{subject(t)}</small>
                  {!creating && (
                    <span className="thread-summary">
                      <span>
                        {draft ? (
                          <>
                            <b>Draft · </b>
                            {draft}
                          </>
                        ) : last ? (
                          <>
                            {last.sender?.id === u.id ? "You · " : ""}
                            {last.text}
                          </>
                        ) : (
                          "Start conversation"
                        )}
                      </span>
                      {!!t.unread && <b className="thread-count">{t.unread}</b>}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
          {!rows.length && (
            <div className="chat-empty">
              <MessageCircle />
              <h3>
                {query
                  ? "No matching conversations"
                  : filter === "Unread"
                    ? "All caught up"
                    : creating
                      ? "No jobs available"
                      : "No conversations yet"}
              </h3>
              {query ? (
                <button onClick={() => setQuery("")}>Clear search</button>
              ) : (
                !!threads.length &&
                !creating && (
                  <button
                    onClick={() => {
                      create(true);
                      search.current?.focus();
                    }}
                  >
                    Start a conversation
                  </button>
                )
              )}
            </div>
          )}
        </div>
        {s.mode !== "standard" && (
          <small className="local-note">
            <span />
            Demo messages stay in FieldPro
          </small>
        )}
      </section>
      {current ? (
        <Conversation
          active={showing && visible && !modal && !creating}
          key={current.job.id}
          thread={current}
          draft={drafts[current.job.id] || { text: "" }}
          update={(next) =>
            setDrafts((ds) => ({ ...ds, [current.job.id]: next }))
          }
          back={() => choose("")}
        />
      ) : (
        <div className="conversation-empty chat-empty">
          <MessagesSquare />
          <h3>Select a conversation</h3>
          <p>Messages and service updates appear here.</p>
        </div>
      )}
    </div>
  );
}
