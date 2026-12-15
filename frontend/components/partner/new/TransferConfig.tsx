"use client";

import { Button } from "@/components/ui/Button";
import { Combobox, type ComboboxOption } from "@/components/ui/Combobox";
import { Field, Input, Select } from "@/components/ui/Field";
import { useLocationGroups, useTransferToInitialGroups } from "@/components/ui/locationGroups";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { api } from "@/lib/api/client";
import type { Locale, PartnerCatalogueItem, PartnerQuoteRequest } from "@/lib/api/types";
import { useCurrency } from "@/lib/currency";
import { useToday } from "@/lib/hooks";
import { addDays, cn, parseISODate, toISODate } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { Car, Search } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { Card, Counter, Layout, useLiveQuote, type Configured } from "./ConfigureStep";

/**
 * Transfer of the partner's clients, with the website's options: any departure point and hotel (it starts from the
 * route picked in the catalogue), one way or round trip, vehicle, luggage and extras.
 */
export function TransferConfig({ item, nationality, serviceLabel, initial, onContinue, onBack, nationalityCard }: { item: PartnerCatalogueItem; nationality: string; serviceLabel: string; initial?: Configured | null; onContinue: (c: Configured) => void; onBack: () => void; nationalityCard: ReactNode }) {
  const t = useTranslations("partnerPanel.newBooking.configure");
  const tb = useTranslations("transfers.booking");
  const locale = useLocale() as Locale;
  const format = useFormatter();
  const { format: money } = useCurrency();
  const today = useToday();
  const groups = useLocationGroups();
  const init = initial?.request.transfer;
  const catalog = useQuery({ queryKey: ["transfer-catalog", locale], queryFn: () => api.transferCatalog({ locale }), staleTime: 60 * 60_000 });

  const [hubId, setHubId] = useState(init?.hub_id ?? item.hub_id);
  const [destination, setDestination] = useState(init?.destination.name ?? item.title.split("→").pop()?.trim() ?? item.title);
  const [point, setPoint] = useState<{ lat: number; lng: number } | null>(init ? { lat: init.destination.lat, lng: init.destination.lng } : item.location);
  const [roundTrip, setRoundTrip] = useState(Boolean(init?.round_trip));
  const [dateState, setDate] = useState<string | null>(init?.pickup_at.slice(0, 10) ?? null);
  const [time, setTime] = useState(init?.pickup_at.slice(11, 16) ?? "10:00");
  const [returnState, setReturnDate] = useState<string | null>(init?.return_at?.slice(0, 10) ?? null);
  const [returnTime, setReturnTime] = useState(init?.return_at?.slice(11, 16) ?? "10:00");
  const [passengers, setPassengers] = useState(init?.passengers ?? 2);
  const [luggage, setLuggage] = useState(init?.luggage ?? 2);
  const [extras, setExtras] = useState<string[]>(init?.extras ?? []);
  const [vehicle, setVehicle] = useState<string | null>(init ? String(init.vehicle_type_id) : item.vehicle_type_id ? String(item.vehicle_type_id) : null);
  const [flight, setFlight] = useState(init?.flight_number ?? "");

  const hubs = catalog.data?.hubs ?? [];
  const hub = hubs.find((h) => h.id === hubId);
  const vehicles = (catalog.data?.vehicles ?? []).filter((v) => !hub?.vehicle_type_ids?.length || hub.vehicle_type_ids.includes(Number(v.code)));
  // The chosen vehicle while it seats everybody, else the first one that does.
  const fits = (v: (typeof vehicles)[number]) => (v.capacity ?? 99) >= passengers;
  const selected = vehicles.find((v) => v.code === vehicle && fits(v)) ?? vehicles.find(fits) ?? vehicles.find((v) => v.code === vehicle) ?? vehicles[0];
  const hubExtras = hub?.extras ?? [];
  const date = dateState ?? (today ? toISODate(addDays(parseISODate(today), 7)) : "");
  const returnDate = returnState ?? (date ? toISODate(addDays(parseISODate(date), 7)) : "");
  const toGroups = useTransferToInitialGroups(hub, Boolean(catalog.data?.live));
  const timeOk = (v: string) => /^\d{2}:\d{2}$/.test(v);

  const pickPlace = (option: ComboboxOption | null) => {
    const { lat, lng } = (option?.data ?? {}) as { lat?: unknown; lng?: unknown };
    setPoint(typeof lat === "number" && typeof lng === "number" ? { lat, lng } : null);
  };

  const request: Omit<PartnerQuoteRequest, "nationality_code"> | null =
    date && timeOk(time) && selected && hubId && point && (!roundTrip || (returnDate >= date && timeOk(returnTime)))
      ? {
          product_type: "transfer",
          id: item.id,
          transfer: {
            hub_id: hubId,
            vehicle_type_id: Number(selected.code),
            destination: { name: destination.trim(), ...point },
            pickup_at: `${date} ${time}`,
            passengers,
            luggage: Math.min(luggage, selected.luggage ?? 60),
            extras: extras.filter((code) => hubExtras.some((x) => x.code === code)),
            ...(roundTrip ? { round_trip: true, return_at: `${returnDate} ${returnTime}` } : {}),
            ...(flight.trim() ? { flight_number: flight.trim() } : {}),
          },
        }
      : null;
  const live = useLiveQuote(request, nationality);
  const day = (iso: string) => format.dateTime(parseISODate(iso), { day: "numeric", month: "short", year: "numeric" });
  const title = `${hub?.name ?? ""} → ${destination}`;
  const subtitle = [date ? `${day(date)} ${time}` : "", roundTrip && returnDate ? `${tb("roundTrip")} ${day(returnDate)} ${returnTime}` : "", selected?.name, t("passengers", { count: passengers })].filter(Boolean).join(" · ");

  return (
    <Layout
      head={
        <>
          <section className="flex items-center gap-4 rounded-card border border-ink-100 bg-white p-4 shadow-card">
            <span className="grid size-14 shrink-0 place-items-center rounded-image bg-partner-100 text-partner-600">
              <Car className="size-6" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold text-ink-900">{hub && destination ? title : item.title}</h2>
              <p className="text-sm text-ink-700">{[serviceLabel, selected?.name].filter(Boolean).join(" · ")}</p>
            </div>
            <Button variant="ghost" onClick={onBack}>
              {t("change")}
            </Button>
          </section>
          {nationalityCard}
        </>
      }
      summaryTitle={hub ? title : item.title}
      summarySubtitle={subtitle}
      live={live}
      serviceLabel={serviceLabel}
      blocked={!request}
      onContinue={() => live.quote && request && onContinue({ request, quote: live.quote, adults: passengers, children: 0, childAges: [], subtitle, title: hub ? title : undefined })}
    >
      <Card title={t("transferTitle")} text={t("transferText")}>
        <div className="flex flex-col gap-5">
          <SegmentedControl
            label={tb("tripType")}
            value={roundTrip ? "round" : "one"}
            onChange={(v) => setRoundTrip(v === "round")}
            options={[
              { value: "one", label: tb("oneWay") },
              { value: "round", label: tb("roundTrip") },
            ]}
            className="max-w-md"
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={tb("from")} htmlFor="cfg-hub" required>
              <Select
                id="cfg-hub"
                value={hubId ?? ""}
                onChange={(e) => {
                  setHubId(Number(e.target.value));
                  setDestination("");
                  setPoint(null);
                  setExtras([]);
                }}
              >
                {hubs.map((h) => (
                  <option key={h.code} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="flex flex-col gap-1">
              <Combobox
                id="cfg-to"
                variant="field"
                label={tb("to")}
                icon={<Search aria-hidden />}
                placeholder={tb("toPlaceholder")}
                value={destination}
                onInputChange={(text) => {
                  setDestination(text);
                  setPoint(null);
                }}
                onSelect={pickPlace}
                groups={toGroups}
                loadGroups={hub?.id ? groups.remote("transfer_to", hub.id) : undefined}
                invalid={!point}
                describedBy={point ? undefined : "cfg-to-hint"}
                emptyText={groups.labels.noMatches}
                clearLabel={groups.labels.clear}
                loadingText={groups.labels.searching}
              />
              {!point && (
                <p id="cfg-to-hint" className="text-sm text-warning">
                  {t("pickDestination")}
                </p>
              )}
            </div>
            <Field label={t("pickupDate")} htmlFor="cfg-tdate" required>
              <Input id="cfg-tdate" type="date" value={date} min={today ?? undefined} onChange={(e) => setDate(e.target.value)} required />
            </Field>
            <Field label={t("pickupTime")} htmlFor="cfg-ttime" required>
              <Input id="cfg-ttime" type="time" value={time} onChange={(e) => setTime(e.target.value)} required />
            </Field>
            {roundTrip && (
              <>
                <Field label={tb("returnDate")} htmlFor="cfg-rdate" required>
                  <Input id="cfg-rdate" type="date" value={returnDate} min={date || undefined} onChange={(e) => setReturnDate(e.target.value)} required />
                </Field>
                <Field label={tb("returnTime")} htmlFor="cfg-rtime" required>
                  <Input id="cfg-rtime" type="time" value={returnTime} onChange={(e) => setReturnTime(e.target.value)} required />
                </Field>
              </>
            )}
            <Field label={t("vehicle")} htmlFor="cfg-vehicle" required>
              <Select id="cfg-vehicle" value={selected?.code ?? ""} onChange={(e) => setVehicle(e.target.value)}>
                {vehicles.map((v) => (
                  <option key={v.code} value={v.code}>
                    {v.capacity ? t("vehicleCapacity", { name: v.name, count: v.capacity }) : v.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("flight")} htmlFor="cfg-flight">
              <Input id="cfg-flight" value={flight} placeholder={tb("flightPlaceholder")} onChange={(e) => setFlight(e.target.value)} autoComplete="off" />
            </Field>
          </div>
          <div className="divide-y divide-ink-100">
            <Counter label={t("passengersLabel")} value={passengers} min={1} max={60} onChange={setPassengers} />
            <Counter label={tb("luggage")} hint={tb("luggageHelper")} value={Math.min(luggage, selected?.luggage ?? 60)} min={0} max={selected?.luggage ?? 60} onChange={setLuggage} />
          </div>
          {hubExtras.length > 0 && (
            <fieldset>
              <legend className="mb-2 text-sm font-semibold text-ink-900">{tb("extras")}</legend>
              <div className="flex flex-wrap gap-2">
                {hubExtras.map((x) => {
                  const on = extras.includes(x.code);
                  return (
                    <label key={x.code} className={cn("inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-pill border px-3.5 text-sm font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-partner-600", on ? "border-partner-600 bg-partner-100 text-partner-600" : "border-ink-300 bg-white text-ink-900")}>
                      <input type="checkbox" className="size-4 accent-partner-600" checked={on} onChange={(e) => setExtras((list) => (e.target.checked ? [...list, x.code] : list.filter((c) => c !== x.code)))} />
                      {x.label} {x.price > 0 ? `+${money(x.price, { decimals: true })}` : tb("free")}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}
        </div>
      </Card>
    </Layout>
  );
}
