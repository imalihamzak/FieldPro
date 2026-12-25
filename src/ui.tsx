import { DateBox, SelectBox, Spinner } from "./controls.tsx";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useId,
  useState,
} from "react";
import { createPortal } from "react-dom";
import type { ReactNode, FormEvent } from "react";
import type { Company, State, User, Job } from "../shared/domain.ts";
import { local, time } from "../shared/domain.ts";
import { X } from "lucide-react";
export type Data = Record<string, any>;
export const homes = {
  Owner: "Overview",
  Dispatcher: "Dispatch",
  Customer: "My home",
  Technician: "My day",
  Billing: "Invoices",
  Platform: "Platform",
};
export const ctx = createContext<{
  s: State;
  c: Company;
  u: User;
  today: string;
  minute: number;
  day: string;
  setDay: (v: string) => void;
  page: string;
  go: (v: string, j?: string) => void;
  open: (j: Job) => void;
  modal: string;
  show: (v: string, d?: Data) => void;
  arg: Data;
  act: (a: string, b?: Data) => Promise<Data | null>;
  msg: (t: string) => void;
  error: string;
  run: (f: () => Promise<unknown>) => Promise<void>;
  switchTo: (slug: string, id: string, j?: string) => void;
  refresh: () => Promise<void>;
  search: string;
  setSearch: (v: string) => void;
  filter: string;
  setFilter: (v: string) => void;
  busy: boolean;
}>(null!);
export const useApp = () => useContext(ctx);
export async function api(path: string, body?: Data) {
  const r = await fetch("/api/v1/" + path, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json", "X-FieldPro": "1" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json();
  if (!r.ok)
    throw Object.assign(Error(data.error || "Request failed"), {
      status: r.status,
    });
  return data;
}
export function dateText(day: string, full = false) {
  return new Date(day + "T12:00Z").toLocaleDateString("en-US", {
    timeZone: "UTC",
    weekday: full ? "long" : "short",
    month: full ? "long" : "short",
    day: "numeric",
  });
}
export function stampText(iso: string, c: Company) {
  let { day, minute } = local(iso, c.zone);
  return dateText(day) + " · " + time(minute);
}
export function money(c: Company, n: number) {
  return (n / 100).toLocaleString("en-US", {
    style: "currency",
    currency: c.currency,
  });
}
export function Avatar({ name }: { name: string }) {
  return (
    <span className={"avatar av" + (name.charCodeAt(2) % 5)}>
      {name
        .split(" ")
        .map((x) => x[0])
        .slice(0, 2)
        .join("")}
    </span>
  );
}
export function Badge({ text }: { text: string }) {
  return (
    <span className={"badge " + text.toLowerCase().replaceAll(" ", "-")}>
      {text}
    </span>
  );
}
export function Dialog({
  title,
  children,
  wide = false,
  drawer = false,
}: {
  title: string;
  children: ReactNode;
  wide?: boolean;
  drawer?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    discard = useRef<HTMLDialogElement>(null),
    { show, error, busy } = useApp();
  useEffect(() => {
    let el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  function close() {
    if (busy) return;
    if (ref.current?.dataset.dirty) discard.current?.showModal();
    else show("");
  }
  return (
    <dialog
      ref={ref}
      onChange={(e) => {
        if ((e.target as HTMLElement).closest("form"))
          ref.current!.dataset.dirty = "1";
      }}
      aria-label={title}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        close();
      }}
      className={drawer ? "drawer" : wide ? "wide" : ""}
    >
      <header>
        <h2>{title}</h2>
        {busy && <Spinner small label="Working" />}
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </header>
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
      <section className="stack">{children}</section>
      <dialog
        ref={discard}
        className="discard"
        aria-label="Discard unsaved changes?"
      >
        <section className="stack">
          <h2>Discard unsaved changes?</h2>
          <p>Closing this window will remove your edits.</p>
          <div className="row wrap">
            <button onClick={() => discard.current?.close()}>
              Keep editing
            </button>
            <button
              className="danger"
              onClick={() => {
                discard.current?.close();
                show("");
              }}
            >
              Discard changes
            </button>
          </div>
        </section>
      </dialog>
    </dialog>
  );
}
export function Field({
  label,
  name,
  value = "",
  items,
  type = "text",
  required = true,
  ...props
}: {
  label: string;
  name: string;
  value?: string | number;
  items?: (string | [string, string])[];
  type?: string;
  required?: boolean;
  [k: string]: any;
}) {
  const today = useApp()?.today;
  const p = {
    name,
    defaultValue: value,
    required,
    "aria-label": label,
    ...props,
  };
  return (
    <label>
      {label}
      {items ? (
        <SelectBox {...p}>
          {items.map((i) =>
            typeof i === "string" ? (
              <option key={i}>{i}</option>
            ) : (
              <option key={i[0]} value={i[0]}>
                {i[1]}
              </option>
            ),
          )}
        </SelectBox>
      ) : type === "date" ? (
        <DateBox today={today} {...p} />
      ) : type === "area" ? (
        <textarea {...p} />
      ) : (
        <input type={type} {...p} />
      )}
    </label>
  );
}
export function Form({
  children,
  submit,
  onSave,
}: {
  children: ReactNode;
  submit: string;
  onSave: (b: Data) => unknown;
}) {
  const busy = useApp()?.busy || false;
  const [saving, setSaving] = useState(false);
  const [issue, setIssue] = useState<{ field: HTMLElement; message: string }>();
  const errorId = useId();
  useEffect(() => {
    if (!issue) return;
    const { field } = issue;
    const clear = () => setIssue(undefined);
    const description = field.getAttribute("aria-describedby");
    field.setAttribute("aria-invalid", "true");
    field.setAttribute("aria-describedby", errorId);
    field.focus({ preventScroll: true });
    field.scrollIntoView({ block: "center", inline: "nearest" });
    field.addEventListener("input", clear);
    return () => {
      field.removeEventListener("input", clear);
      field.removeAttribute("aria-invalid");
      if (description) field.setAttribute("aria-describedby", description);
      else field.removeAttribute("aria-describedby");
    };
  }, [issue, errorId]);
  return (
    <form
      className="stack"
      noValidate
      onSubmit={async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (busy || saving) return;
        const form = e.currentTarget;
        const field = form.querySelector<HTMLElement>(
          'input:invalid, textarea:invalid, [data-missing], .drop-area [aria-busy="true"]',
        );
        if (field) {
          const message =
            field instanceof HTMLInputElement ||
            field instanceof HTMLTextAreaElement
              ? field.validationMessage
              : field.hasAttribute("data-missing")
                ? "Choose a value to continue."
                : "Wait for the image to finish loading.";
          setIssue({ field, message });
          return;
        }
        setIssue(undefined);
        setSaving(true);
        try {
          await onSave(Object.fromEntries(new FormData(form)));
        } finally {
          setSaving(false);
        }
      }}
    >
      {children}
      {issue &&
        createPortal(
          <span className="field-error" id={errorId} role="alert">
            {issue.message}
          </span>,
          issue.field.closest("label") || issue.field.parentElement!,
        )}
      <button className="primary" disabled={busy || saving} aria-busy={saving}>
        {saving && <Spinner small label="Submitting" />}
        {submit}
      </button>
    </form>
  );
}
export function Empty({ text = "No matching records" }: { text?: string }) {
  return <div className="empty">{text}</div>;
}
export function Jobs({ jobs }: { jobs: Job[] }) {
  let { open, c } = useApp();
  return (
    <div className="panel rows">
      {jobs.map((j) => (
        <button key={j.id} onClick={() => open(j)}>
          <div>
            <small>
              {j.number} · {dateText(j.visits.at(-1)?.day || j.requested)}
            </small>
            <strong>{j.service}</strong>
            {c.customers.find((k) => k.id === j.customer)?.name}
          </div>
          <Badge text={j.status} />
        </button>
      ))}
      {!jobs.length && <Empty />}
    </div>
  );
}
