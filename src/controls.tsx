import {
  Children,
  isValidElement,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { ReactNode, KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  CloudUpload,
  ImagePlus,
  X,
} from "lucide-react";
import { plus } from "../shared/domain.ts";

type ControlProps = {
  name?: string;
  "aria-label"?: string;
  required?: boolean;
  value?: string | number;
  defaultValue?: string | number;
  onChange?: (event: { target: { value: string } }) => void;
};
function useValue(props: ControlProps, fallback: string) {
  const [local, setLocal] = useState(String(props.defaultValue ?? fallback));
  const value = String(props.value ?? local);
  const commit = (next: string, trigger: HTMLButtonElement) => {
    setLocal(next);
    props.onChange?.({ target: { value: next } });
    const dialog = trigger.closest("dialog");
    if (dialog && trigger.form) dialog.dataset.dirty = "1";
    trigger.dispatchEvent(new Event("input", { bubbles: true }));
  };
  return { value, commit };
}

// Keep the popup in the same top layer as its trigger, outside scrollable panels.
export function usePopup(preferredWidth?: number) {
  const anchor = useRef<HTMLButtonElement>(null),
    panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false),
    id = useId();
  const close = (focus = true) => {
    setOpen(false);
    if (focus) anchor.current?.focus({ preventScroll: true });
  };
  useLayoutEffect(() => {
    if (!open) return;
    const btn = anchor.current!,
      el = panel.current!;
    const position = () => {
      const box = btn.getBoundingClientRect(),
        vw = document.documentElement.clientWidth,
        vh = window.visualViewport?.height ?? window.innerHeight;
      const date = el.classList.contains("calendar-popup");
      const bounds = btn.closest("dialog")?.getBoundingClientRect();
      if (
        box.bottom < Math.max(0, bounds?.top ?? 0) ||
        box.top > Math.min(vh, bounds?.bottom ?? vh)
      ) {
        close(false);
        return;
      }
      const width = Math.min(
        vw - 24,
        preferredWidth ?? (date ? 332 : Math.max(196, box.width)),
      );
      el.style.width = width + "px";
      el.style.left = Math.max(12, Math.min(box.left, vw - width - 12)) + "px";
      const below = vh - box.bottom - 16,
        above = box.top - 16;
      const need = date ? 380 : Math.min(301, el.scrollHeight + 2);
      const up = below < need && above > below,
        room = up ? above : below;
      const center = room < Math.min(need, date ? 320 : 135);
      el.style.maxHeight =
        (center ? vh - 24 : Math.min(room, date ? 430 : 301)) + "px";
      el.style.top =
        (center
          ? Math.max(12, (vh - el.offsetHeight) / 2)
          : up
            ? box.top - el.offsetHeight - 6
            : box.bottom + 6) + "px";
    };
    const outside = (event: Event) => {
      const target = event.target as Node;
      if (!btn.contains(target) && !el.contains(target)) close(false);
    };
    const key = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
    };
    position();
    const observer = new ResizeObserver(position);
    observer.observe(el);
    observer.observe(btn);
    window.addEventListener("resize", position);
    window.visualViewport?.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside, true);
    document.addEventListener("keydown", key, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", position);
      window.visualViewport?.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside, true);
      document.removeEventListener("keydown", key, true);
    };
  }, [open, preferredWidth]);
  const layer = (children: ReactNode) =>
    open
      ? createPortal(
          children,
          anchor.current?.closest("dialog") || document.body,
        )
      : null;
  return { anchor, panel, open, setOpen, close, layer, id };
}
const flatText = (children: ReactNode) => Children.toArray(children).join("");
export function SelectBox({
  children,
  ...props
}: ControlProps & { children: ReactNode }) {
  const opts = Children.toArray(children).flatMap((node) => {
    if (
      !isValidElement<{
        value?: string | number;
        children?: ReactNode;
        disabled?: boolean;
      }>(node)
    )
      return [];
    const text = flatText(node.props.children);
    return [
      {
        key: String(node.props.value ?? text),
        text,
        disabled: !!node.props.disabled,
      },
    ];
  });
  const { value, commit } = useValue(props, opts[0]?.key ?? "");
  const { anchor, panel, open, setOpen, close, id, layer } = usePopup();
  const [index, highlight] = useState(0);
  const search = useRef({ at: 0, term: "" });
  useEffect(() => {
    if (!open) search.current.term = "";
  }, [open]);
  const selected = opts.findIndex((o) => o.key === value),
    current = selected === -1 ? 0 : selected;
  const choice = opts[current],
    first = opts.findIndex((o) => !o.disabled);
  const begin = (index = choice && !choice.disabled ? current : first) => {
    if (index < 0) return;
    highlight(index);
    setOpen(true);
  };
  const pick = (i: number) => {
    if (!opts[i] || opts[i].disabled) return;
    if (opts[i].key !== value) commit(opts[i].key, anchor.current!);
    close();
  };
  useLayoutEffect(() => {
    if (open)
      panel.current?.children[index]?.scrollIntoView({ block: "nearest" });
  }, [index, open]);
  const keyboard = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "Tab") {
      if (open) close(false);
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if ([" ", "Enter", "ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) {
      e.preventDefault();
      if (!open) {
        if (e.key === "End") begin(opts.findLastIndex((o) => !o.disabled));
        else if (e.key === "Home") begin(first);
        else begin();
        return;
      }
      if (e.key === "Enter" || e.key === " ") {
        pick(index);
        return;
      }
      const next = e.key === "ArrowDown" || e.key === "Home" ? 1 : -1;
      let i = e.key === "Home" ? -1 : e.key === "End" ? opts.length : index;
      do {
        i += next;
      } while (opts[i]?.disabled);
      if (opts[i]) highlight(i);
    } else if (e.key.length === 1) {
      e.preventDefault();
      const now = Date.now(),
        term =
          (now - search.current.at < 700 ? search.current.term : "") +
          e.key.toLowerCase();
      search.current = { at: now, term };
      const i = opts.findIndex(
        (o) => !o.disabled && o.text.toLowerCase().startsWith(term),
      );
      if (i >= 0) {
        highlight(i);
        setOpen(true);
      }
    }
  };
  return (
    <span className="fp-control">
      {props.name && (
        <input type="hidden" name={props.name} value={choice?.key ?? ""} />
      )}
      <button
        ref={anchor}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-required={props.required}
        aria-label={props["aria-label"]}
        aria-activedescendant={
          open && index >= 0 ? id + "-" + index : undefined
        }
        data-missing={(props.required && !choice?.key) || undefined}
        className="control-button"
        disabled={!opts.length && !props.required}
        onKeyDown={keyboard}
        onClick={() => (open ? close() : begin())}
      >
        <span>{choice?.text || "Select an option"}</span>
        <ChevronDown />
      </button>
      {layer(
        <div
          ref={panel}
          className="field-popup options"
          id={id}
          role="listbox"
          aria-label={props["aria-label"] || "Choices"}
          onMouseDown={(e) => e.preventDefault()}
        >
          {opts.map((o, i) => (
            <div
              key={o.key}
              id={id + "-" + i}
              role="option"
              aria-selected={i === current}
              aria-disabled={o.disabled}
              data-highlighted={i === index}
              onPointerMove={(e) => {
                if (e.pointerType === "mouse" && !o.disabled) highlight(i);
              }}
              onClick={() => pick(i)}
            >
              <span>{o.text}</span>
              {i === current && <Check />}
            </div>
          ))}
        </div>,
      )}
    </span>
  );
}

const iso = (date: Date) => date.toISOString().slice(0, 10);
const asDate = (v: string) => new Date(v + "T12:00:00Z");
const format = (v: string, style: Intl.DateTimeFormatOptions) =>
  asDate(v).toLocaleDateString("en-US", { ...style, timeZone: "UTC" });
function shifted(v: string, n: number) {
  const d = asDate(v),
    num = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  const last = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0),
  ).getUTCDate();
  d.setUTCDate(Math.min(num, last));
  return iso(d);
}
export function DateBox(
  props: ControlProps & {
    min?: string;
    max?: string;
    today?: string;
    display?: string;
  },
) {
  const { anchor, panel, open, setOpen, close, layer, id } = usePopup();
  const {
    min = "1900-01-01",
    max = "2199-12-31",
    today = new Date().toLocaleDateString("sv-SE"),
  } = props;
  const { value, commit } = useValue(props, "");
  const clamp = (v: string) => (v < min ? min : v > max ? max : v);
  const [cursor, move] = useState(clamp(value || today)),
    [months, overview] = useState(false);
  const first = cursor.slice(0, 8) + "01",
    start = plus(first, -asDate(first).getUTCDay()),
    year = cursor.slice(0, 4);
  function choose(next: string) {
    if (next !== value) commit(next, anchor.current!);
    close();
  }
  useLayoutEffect(() => {
    if (open)
      panel.current
        ?.querySelector<HTMLButtonElement>('[data-cursor="true"]')
        ?.focus({ preventScroll: true });
  }, [open, cursor, months]);
  function keyboard(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Tab") {
      const nodes = [
        ...panel.current!.querySelectorAll<HTMLButtonElement>(
          'button:not([disabled]):not([tabindex="-1"])',
        ),
      ];
      if (document.activeElement === (e.shiftKey ? nodes[0] : nodes.at(-1))) {
        e.preventDefault();
        (e.shiftKey ? nodes.at(-1) : nodes[0])?.focus();
      }
      return;
    }
    const offset = (
      {
        ArrowLeft: -1,
        ArrowRight: 1,
        ArrowUp: months ? -3 : -7,
        ArrowDown: months ? 3 : 7,
      } as Record<string, number>
    )[e.key];
    let next = "";
    if (offset) next = months ? shifted(cursor, offset) : plus(cursor, offset);
    if (e.key === "PageUp" || e.key === "PageDown")
      next = shifted(
        cursor,
        (e.shiftKey || months ? 12 : 1) * (e.key === "PageUp" ? -1 : 1),
      );
    if (e.key === "Home" || e.key === "End")
      next = months
        ? year + (e.key === "Home" ? "-01-01" : "-12-01")
        : plus(cursor, (e.key === "Home" ? 0 : 6) - asDate(cursor).getUTCDay());
    if (next) {
      e.preventDefault();
      move(clamp(next));
    }
  }
  const step = months ? 12 : 1;
  const display =
    props.display ??
    (value
      ? format(value, { month: "short", year: "numeric", day: "numeric" })
      : "Select date");
  return (
    <span className="fp-control date-box">
      {props.name && <input type="hidden" name={props.name} value={value} />}
      <button
        type="button"
        ref={anchor}
        className="control-button"
        aria-label={[props["aria-label"], display].filter(Boolean).join(", ")}
        aria-haspopup="dialog"
        aria-controls={open ? id : undefined}
        aria-expanded={open}
        data-missing={(props.required && !value) || undefined}
        onClick={() => {
          move(clamp(value || today));
          overview(false);
          setOpen(!open);
        }}
      >
        <CalendarDays />
        <span>{display}</span>
        <ChevronDown />
      </button>
      {layer(
        <div
          className="field-popup calendar-popup"
          id={id}
          ref={panel}
          role="dialog"
          aria-label="Choose date"
          onKeyDown={keyboard}
        >
          <div className="calendar-top">
            <button
              type="button"
              aria-label={months ? "Previous year" : "Previous month"}
              disabled={
                (months ? year : first.slice(0, 7)) <=
                min.slice(0, months ? 4 : 7)
              }
              onClick={() => move(clamp(shifted(cursor, -step)))}
            >
              <ChevronLeft />
            </button>
            <button
              type="button"
              aria-live="polite"
              onClick={() => overview(!months)}
            >
              {months
                ? year
                : format(cursor, { month: "long", year: "numeric" })}
              <ChevronDown />
            </button>
            <button
              type="button"
              aria-label={months ? "Next year" : "Next month"}
              disabled={
                (months ? year : first.slice(0, 7)) >=
                max.slice(0, months ? 4 : 7)
              }
              onClick={() => move(clamp(shifted(cursor, step)))}
            >
              <ChevronRight />
            </button>
          </div>
          {months ? (
            <div className="month-grid">
              {Array.from({ length: 12 }, (_, i) => {
                const v = year + "-" + String(i + 1).padStart(2, "0") + "-01",
                  here = v === first;
                return (
                  <button
                    type="button"
                    key={v}
                    tabIndex={here ? 0 : -1}
                    data-cursor={here}
                    disabled={v > max || shifted(v, 1) <= min}
                    aria-pressed={here}
                    onClick={() => {
                      move(clamp(v));
                      overview(false);
                    }}
                  >
                    {format(v, { month: "short" })}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="date-grid">
              {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
                <span key={d}>{d}</span>
              ))}
              {Array.from({ length: 42 }, (_, i) => {
                const v = plus(start, i);
                return (
                  <button
                    type="button"
                    key={v}
                    aria-label={format(v, {
                      month: "long",
                      day: "numeric",
                      year: "numeric",
                    })}
                    aria-pressed={v === value}
                    aria-current={today === v ? "date" : undefined}
                    data-cursor={cursor === v}
                    data-other={v.slice(0, 7) !== first.slice(0, 7)}
                    tabIndex={cursor === v ? 0 : -1}
                    disabled={v < min || v > max}
                    onClick={() => choose(v)}
                  >
                    {Number(v.slice(-2))}
                  </button>
                );
              })}
            </div>
          )}
          <div className="calendar-bottom">
            {!props.required && props.name && (
              <button type="button" onClick={() => choose("")}>
                Clear
              </button>
            )}
            <button type="button" onClick={() => close()}>
              Cancel
            </button>
            <button
              className="today"
              type="button"
              disabled={today < min || today > max}
              onClick={() => choose(today)}
            >
              Today
            </button>
          </div>
        </div>,
      )}
    </span>
  );
}
export function FileBox({
  label,
  limit = 3145728,
  onPick,
  resetKey,
  disabled = false,
}: {
  label: string;
  disabled?: boolean;
  limit?: number;
  onPick: (file?: File, data?: string) => void;
  resetKey?: string;
}) {
  const input = useRef<HTMLInputElement>(null),
    sequence = useRef(0),
    action = useRef<HTMLButtonElement>(null);
  const formatLimit =
    limit >= 1048576 ? limit / 1048576 + " MB" : limit / 1024 + " KB";
  const fieldId = useId();
  useEffect(
    () => () => {
      sequence.current++;
    },
    [],
  );
  const [preview, setPreview] = useState(""),
    [name, setName] = useState(""),
    [error, fail] = useState(""),
    [drag, setDrag] = useState(false),
    [loading, wait] = useState(false);
  useEffect(() => {
    if (resetKey === "empty") {
      setName("");
      setPreview("");
    }
  }, [resetKey]);
  function choose(file?: File) {
    if (disabled) return;
    const request = ++sequence.current;
    setName("");
    setPreview("");
    fail("");
    onPick();
    wait(false);
    const dialog = input.current?.closest("dialog");
    if (dialog && input.current?.form) dialog.dataset.dirty = "1";
    if (!file) {
      action.current?.focus();
      return;
    }
    if (
      !file.size ||
      file.size > limit ||
      !["image/png", "image/jpeg"].includes(file.type)
    ) {
      fail("Choose a JPEG or PNG up to " + formatLimit + ".");
      return;
    }
    wait(true);
    const reader = new FileReader();
    reader.onload = async () => {
      if (request !== sequence.current) return;
      const src = String(reader.result),
        img = new Image();
      img.src = src;
      try {
        await img.decode();
      } catch {
        if (request === sequence.current) {
          fail("This image can't be opened. Choose another JPEG or PNG.");
          wait(false);
        }
        return;
      }
      if (request !== sequence.current) return;
      setPreview(src);
      setName(file.name);
      onPick(file, src);
      wait(false);
      action.current?.dispatchEvent(new Event("input"));
    };
    reader.onerror = () => {
      if (request === sequence.current) {
        wait(false);
        fail("Couldn’t read this image. Try another file.");
      }
    };
    reader.readAsDataURL(file);
  }
  return (
    <div className="file-field">
      <span id={fieldId}>{label}</span>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg"
        hidden
        aria-label={label}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) choose(f);
          e.target.value = "";
        }}
      />
      <div
        className={"drop-area" + (drag ? " dragging" : "")}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(!disabled);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          choose(e.dataTransfer.files[0]);
        }}
      >
        <button
          ref={action}
          type="button"
          disabled={disabled}
          aria-describedby={fieldId}
          onClick={() => input.current?.click()}
          aria-busy={loading}
        >
          {loading ? (
            <Spinner small label="Reading image" />
          ) : preview ? (
            <img src={preview} alt="" />
          ) : (
            <CloudUpload />
          )}
          <span>
            <b>
              {name || "Choose image"}
              {!name && <span className="drop-hint"> or drop it here</span>}
            </b>
            <small>
              {name ? "Replace image" : "JPEG or PNG · Up to " + formatLimit}
            </small>
          </span>
          {!name && <ImagePlus />}
        </button>
        {name && (
          <button
            type="button"
            disabled={disabled}
            aria-label="Remove image"
            onClick={() => choose()}
          >
            <X />
          </button>
        )}
      </div>
      {error && (
        <div className="file-error" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
export function Spinner({
  small = false,
  label = "Loading FieldPro",
}: {
  small?: boolean;
  label?: string;
}) {
  return (
    <span
      role="status"
      aria-label={label}
      className={"fp-loader" + (small ? " mini" : "")}
    >
      <span className="orbit" />
      {!small && <img alt="" src="/mark.svg" />}
    </span>
  );
}
export function Loading({ label }: { label?: string }) {
  return (
    <div className="load-screen">
      <Spinner label={label} />
    </div>
  );
}
