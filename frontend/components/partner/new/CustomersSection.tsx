"use client";

import { Button } from "@/components/ui/Button";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { parseCustomerList } from "@/lib/customer-list";
import { useNationality } from "@/lib/nationality";
import { BedDouble, CircleCheck, ClipboardPaste, FileUp, Info } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { useWatch, type UseFormReturn } from "react-hook-form";
import { Chip } from "../shared";
import type { ClientValues } from "./ClientStep";
import type { ConfiguredRoom } from "./ConfigureStep";

/** Which customers sleep in each room: adults in order, children in the order of the rooms (as the server seats them). */
function customersByRoom(rooms: ConfiguredRoom[], customers: ClientValues["travellers"]): number[][] {
  const adults = customers.flatMap((c, i) => (c.type === "adult" ? [i] : []));
  const children = customers.flatMap((c, i) => (c.type === "child" ? [i] : []));
  return rooms.map((room) => [
    ...adults.splice(0, room.adults),
    ...room.childAges.flatMap((age) => {
      const at = children.findIndex((i) => customers[i].age === age);
      return at >= 0 ? children.splice(at, 1) : [];
    }),
  ]);
}

/**
 * Everybody on the booking, each with their own name, nationality, passport and contact, grouped by room (rooming
 * list). Long lists are pasted from a spreadsheet or uploaded as CSV. The first customer is the lead client above.
 */
export function CustomersSection({ form, rooms, nationality }: { form: UseFormReturn<ClientValues>; rooms?: ConfiguredRoom[]; nationality: string }) {
  const t = useTranslations("partnerPanel.newBooking.customers");
  const tc = useTranslations("partnerPanel.newBooking.client");
  const { data } = useNationality();
  const countries = data?.countries ?? [];
  const [pasting, setPasting] = useState(false);
  const [text, setText] = useState("");
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const customers = useWatch({ control: form.control, name: "travellers" });
  const errors = form.formState.errors.travellers;

  const complete = customers.filter((c) => c.first_name.trim() && c.last_name.trim()).length;
  const groupOf = (code: string) => countries.find((c) => c.code === code)?.group;
  const priced = groupOf(nationality);
  const others = customers.filter((c) => c.nationality && priced && groupOf(c.nationality)?.code !== priced.code);

  const importList = (raw: string) => {
    const list = parseCustomerList(raw, countries);
    if (!list.length) return setNotice({ ok: false, text: t("importEmpty") });
    list.slice(0, customers.length).forEach((c, i) => {
      form.setValue(`travellers.${i}`, { ...customers[i], ...c, nationality: c.nationality || customers[i].nationality }, { shouldDirty: true });
    });
    void form.trigger("travellers");
    const unknown = list.slice(0, customers.length).filter((c) => !c.nationality).length;
    setNotice(
      list.length === customers.length
        ? { ok: unknown === 0, text: [t("imported", { count: list.length }), unknown ? t("importUnknown", { count: unknown }) : ""].filter(Boolean).join(" ") }
        : { ok: false, text: t("importMismatch", { listed: list.length, booked: customers.length }) },
    );
    setPasting(false);
    setText("");
  };

  const row = (i: number) => {
    const c = customers[i];
    const e = errors?.[i];
    const id = `tr-${i}`;
    return (
      <li key={i} className="grid gap-x-3 gap-y-2.5 py-3.5 sm:grid-cols-3" data-testid="customer-row">
        <p className="flex items-center gap-2 text-sm font-semibold text-ink-900 sm:col-span-3">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-partner-100 text-xs font-bold text-partner-600" aria-hidden>
            {i + 1}
          </span>
          {i === 0 ? t("lead") : c.type === "adult" ? tc("travellerAdult", { n: i + 1 }) : tc("travellerChild", { n: i + 1, age: c.age ?? "?" })}
        </p>
        <Field label={tc("firstName")} htmlFor={`${id}-first`} error={e?.first_name?.message} required>
          <Input id={`${id}-first`} autoComplete="off" invalid={Boolean(e?.first_name)} {...form.register(`travellers.${i}.first_name`)} />
        </Field>
        <Field label={tc("lastName")} htmlFor={`${id}-last`} error={e?.last_name?.message} required>
          <Input id={`${id}-last`} autoComplete="off" invalid={Boolean(e?.last_name)} {...form.register(`travellers.${i}.last_name`)} />
        </Field>
        <Field label={t("nationality")} htmlFor={`${id}-nat`}>
          <Select id={`${id}-nat`} searchable value={c.nationality} onChange={(ev) => form.setValue(`travellers.${i}.nationality`, ev.target.value, { shouldDirty: true })}>
            <option value="">{t("noNationality")}</option>
            {countries.map((k) => (
              <option key={k.code} value={k.code}>
                {k.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t("passport")} htmlFor={`${id}-pass`}>
          <Input id={`${id}-pass`} autoComplete="off" maxLength={40} {...form.register(`travellers.${i}.passport_number`)} />
        </Field>
        <Field label={t("phone")} htmlFor={`${id}-phone`}>
          <Input id={`${id}-phone`} type="tel" autoComplete="off" maxLength={40} {...form.register(`travellers.${i}.phone`)} />
        </Field>
        <Field label={t("email")} htmlFor={`${id}-email`} error={e?.email?.message}>
          <Input id={`${id}-email`} type="email" autoComplete="off" invalid={Boolean(e?.email)} {...form.register(`travellers.${i}.email`)} />
        </Field>
      </li>
    );
  };

  return (
    <section className="flex flex-col gap-4 rounded-card border border-ink-100 bg-white p-5 shadow-card" aria-labelledby="cl-travellers" data-testid="customers">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="cl-travellers" className="text-h4 text-ink-900">
            {t("title", { count: customers.length })}
          </h2>
          <p className="mt-1 text-sm text-ink-500">{rooms?.length ? t("textRooms") : t("text")}</p>
        </div>
        <Chip icon={<CircleCheck aria-hidden />} tone={complete === customers.length ? "success" : "neutral"}>
          {t("complete", { done: complete, count: customers.length })}
        </Chip>
      </div>

      {customers.length > 1 && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" className="h-10 border-partner-600 text-partner-600 hover:bg-partner-100" aria-expanded={pasting} onClick={() => setPasting((p) => !p)} icon={<ClipboardPaste className="size-4" aria-hidden />}>
              {t("paste")}
            </Button>
            <Button variant="outline" size="sm" className="h-10 border-partner-600 text-partner-600 hover:bg-partner-100" onClick={() => file.current?.click()} icon={<FileUp className="size-4" aria-hidden />}>
              {t("upload")}
            </Button>
            <input
              ref={file}
              type="file"
              accept=".csv,.txt,text/csv,text/plain"
              className="sr-only"
              tabIndex={-1}
              aria-label={t("upload")}
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) importList(await f.text());
              }}
            />
          </div>
          {pasting && (
            <div className="flex flex-col gap-2 rounded-image bg-partner-100 p-3.5">
              <label htmlFor="cl-paste" className="text-sm font-semibold text-ink-900">
                {t("pasteLabel")}
              </label>
              <p className="text-xs text-ink-700">{t("pasteHint")}</p>
              <Textarea id="cl-paste" rows={5} value={text} onChange={(e) => setText(e.target.value)} className="bg-white font-mono text-sm" />
              <Button variant="partner" size="sm" className="h-10 self-start" disabled={!text.trim()} onClick={() => importList(text)}>
                {t("fill")}
              </Button>
            </div>
          )}
          {notice && (
            <p className={notice.ok ? "rounded-image bg-success-100 p-3 text-sm text-ink-900" : "rounded-image bg-warning-100 p-3 text-sm text-ink-900"} role="status">
              {notice.text}
            </p>
          )}
        </div>
      )}

      {rooms?.length ? (
        customersByRoom(rooms, customers).map((list, r) => (
          <div key={r}>
            <h3 className="flex flex-wrap items-center justify-between gap-2 rounded-control bg-sand-50 px-3 py-2.5 text-sm font-bold text-ink-900">
              <span className="inline-flex items-center gap-2">
                <BedDouble className="size-4 shrink-0 text-partner-600" aria-hidden />
                {t("room", { n: r + 1, name: rooms[r].name })}
              </span>
              {rooms[r].meal_plan && <span className="text-xs font-semibold text-success">{rooms[r].meal_plan}</span>}
            </h3>
            <ol className="divide-y divide-ink-100">{list.map(row)}</ol>
          </div>
        ))
      ) : (
        <ol className="divide-y divide-ink-100">{customers.map((_, i) => row(i))}</ol>
      )}

      {others.length > 0 && priced && (
        <p className="flex items-start gap-2 rounded-image bg-warning-100 p-3 text-sm text-ink-900" role="status" data-testid="mixed-groups">
          <Info className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          {t("mixedGroups", { count: others.length, group: priced.name })}
        </p>
      )}
    </section>
  );
}
