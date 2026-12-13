"use client";

import { RoutePreview } from "@/components/map/RoutePreview";
import { HAS_GOOGLE_MAPS_KEY } from "@/lib/maps/urls";
import { AppImage } from "@/components/ui/AppImage";
import { Button } from "@/components/ui/Button";
import { Combobox, type ComboboxGroup, type ComboboxOption } from "@/components/ui/Combobox";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { useLocationGroups, useTransferToInitialGroups } from "@/components/ui/locationGroups";
import { QuantityStepper } from "@/components/ui/QuantityStepper";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useRouter } from "@/i18n/navigation";
import { api, ApiError } from "@/lib/api/client";
import type { CurrencyCode, Locale, TransferBookingQuote, TransferBookingQuoteRequest, TransferCatalog, TransferQuoteRequest } from "@/lib/api/types";
import { useGoogleMapsConsent } from "@/lib/consent";
import { Price, useCurrency } from "@/lib/currency";
import { useDebounced, useToday } from "@/lib/hooks";
import { useGooglePlaces } from "@/lib/maps/places";
import { useNationalityCode } from "@/lib/nationality";
import { PhoneField } from "@/components/ui/PhoneField";
import { whatsappHref } from "@/lib/site";
import { addDays, cn, parseISODate, toISODate } from "@/lib/utils";
import { useQueries, useQuery } from "@tanstack/react-query";
import { AlertCircle, AlertTriangle, Briefcase, Clock, Globe, Loader2, Mail, MapPin, MessageCircle, Route as RouteIcon, Search, UsersRound } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";

type LatLng = { lat: number; lng: number };

const TIMES = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);
const KM_PER_MILE = 1.609344;

/**
 * Figma Transfer / Desktop (105:32635) and Mobile (105:36398): Route, Vehicle and Details steps with a
 * live "Your quote" panel (empty map, calculating, outside coverage, estimated and priced states).
 * "Continue to payment" creates the transfer booking (POST /bookings) and opens its payment page.
 */
export function TransferBooking({
  catalog,
  initial,
}: {
  catalog: TransferCatalog;
  /** `returnDate` starts the form as a round trip (e.g. check-in / check-out of a booked stay). */
  initial?: Partial<Pick<TransferQuoteRequest, "hub" | "destination" | "date" | "vehicle" | "point" | "passengers"> & { returnDate: string }>;
}) {
  const t = useTranslations("transfers");
  const tb = useTranslations("transfers.booking");
  const tm = useTranslations("map");
  const id = useId();
  const router = useRouter();
  const today = useToday();
  const locale = useLocale() as Locale;
  const nationality = useNationalityCode();
  const groups = useLocationGroups();
  const { hubs, vehicles, live } = catalog;

  const initialHub = hubs.some((h) => h.code === initial?.hub) ? initial!.hub! : (hubs[0]?.code ?? "");
  const [hub, setHub] = useState(initialHub);
  const [hubText, setHubText] = useState(() => hubs.find((h) => h.code === initialHub)?.name ?? "");
  const [destination, setDestination] = useState(initial?.destination ?? "");
  const [point, setPoint] = useState<LatLng | null>(initial?.point ?? null);
  const [roundTrip, setRoundTrip] = useState<"one_way" | "round_trip">(initial?.returnDate ? "round_trip" : "one_way");
  const [dateState, setDate] = useState<string | null>(initial?.date || null);
  const [time, setTime] = useState("10:00");
  const [returnDateState, setReturnDate] = useState<string | null>(initial?.returnDate || null);
  const [returnTime, setReturnTime] = useState("10:00");
  const [vehicle, setVehicle] = useState<string>(vehicles.some((v) => v.code === initial?.vehicle) ? initial!.vehicle! : (vehicles[0]?.code ?? ""));
  const [passengers, setPassengers] = useState(initial?.passengers ?? 2);
  const [luggage, setLuggage] = useState(2);
  const [extras, setExtras] = useState<string[]>([]);
  const [flight, setFlight] = useState("");
  const [notes, setNotes] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [unit, setUnit] = useState<"km" | "mi">("km");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const minDate = today ? toISODate(addDays(parseISODate(today), 1)) : undefined;
  const date = dateState ?? (today ? toISODate(addDays(parseISODate(today), 7)) : "");
  const returnDate = returnDateState ?? (date ? toISODate(addDays(parseISODate(date), 7)) : "");

  const selectedHub = hubs.find((h) => h.code === hub);
  const hubPoint = selectedHub && typeof selectedHub.lat === "number" && typeof selectedHub.lng === "number" ? { lat: selectedHub.lat, lng: selectedHub.lng } : null;
  const hubName = selectedHub?.name ?? hub;
  const hubVehicles = vehicles.filter((v) => !selectedHub?.vehicle_type_ids?.length || selectedHub.vehicle_type_ids.includes(Number(v.code)));
  const selectedVehicle = hubVehicles.find((v) => v.code === vehicle) ?? hubVehicles[0];
  const hubExtras = selectedHub?.extras ?? [];
  const capacity = selectedVehicle?.capacity ?? 60;
  const luggageCap = selectedVehicle?.luggage ?? 60;

  // Google Places Autocomplete for the drop-off (with a key and consent), biased to the hub.
  const mapsConsent = useGoogleMapsConsent();
  const googlePlaces = useGooglePlaces({ enabled: mapsConsent === "allowed", locale, bias: hubPoint, radiusKm: selectedHub?.radius_km, groupLabel: tm("googlePlaces"), icon: <Globe aria-hidden /> });
  const remotePlaces = live && selectedHub?.id ? groups.remote("transfer_to", selectedHub.id) : undefined;
  const placesGroup = groups.places(selectedHub);
  const toGroups = useTransferToInitialGroups(selectedHub, live);
  const loadDestinations = async (query: string, signal: AbortSignal): Promise<ComboboxGroup[]> => {
    const [own, google] = await Promise.allSettled([remotePlaces ? remotePlaces(query, signal) : Promise.resolve([placesGroup]), googlePlaces.search(query, signal)]);
    const result = own.status === "fulfilled" ? own.value : [placesGroup];
    return google.status === "fulfilled" && google.value ? [...result, google.value] : result;
  };
  const seq = useRef(0);
  const pickDestination = (option: ComboboxOption | null) => {
    seq.current += 1;
    if (option?.data?.type === "google") {
      const mine = seq.current;
      setPoint(null);
      googlePlaces
        .resolve(option)
        .then((place) => {
          if (seq.current === mine) setPoint(place ? { lat: place.lat, lng: place.lng } : null);
        })
        .catch(() => undefined);
      return;
    }
    const lat = option?.data?.lat;
    const lng = option?.data?.lng;
    // Mock catalogue: places have no coordinates; the hub point stands in so the route can be priced.
    setPoint(typeof lat === "number" && typeof lng === "number" ? { lat, lng } : option && !live ? (hubPoint ?? { lat: 0, lng: 0 }) : null);
  };

  const dest = destination.trim();
  const quoteRequest: TransferBookingQuoteRequest | null =
    selectedHub && selectedVehicle && point && dest && date
      ? {
          hub,
          vehicle: selectedVehicle.code,
          destination: { name: dest, lat: point.lat, lng: point.lng },
          pickup_at: `${date} ${time}`,
          round_trip: roundTrip === "round_trip",
          return_at: roundTrip === "round_trip" ? `${returnDate} ${returnTime}` : undefined,
          passengers: Math.min(passengers, capacity),
          luggage: Math.min(luggage, luggageCap),
          extras: extras.filter((code) => hubExtras.some((x) => x.code === code)),
        }
      : null;
  const debounced = useDebounced(quoteRequest, 350);
  const settled = JSON.stringify(debounced) === JSON.stringify(quoteRequest);
  const quote = useQuery({
    queryKey: ["transfer-booking-quote", debounced, nationality, locale],
    queryFn: ({ signal }) => api.quoteTransferBooking(debounced!, { locale, nationality, signal }, catalog),
    enabled: Boolean(debounced),
    retry: false,
    staleTime: 5 * 60_000,
  });
  // "from" price per vehicle for this route (one-way, one guest, no extras).
  const vehicleQuotes = useQueries({
    queries: hubVehicles.map((v) => {
      const body = debounced ? { ...debounced, vehicle: v.code, round_trip: false, return_at: undefined, passengers: 1, luggage: 0, extras: [] } : null;
      return {
        queryKey: ["transfer-booking-quote", body ?? v.code, nationality, locale],
        queryFn: ({ signal }: { signal: AbortSignal }) => api.quoteTransferBooking(body!, { locale, nationality, signal }, catalog),
        enabled: Boolean(body),
        retry: false,
        staleTime: 5 * 60_000,
      };
    }),
  });

  const outside = quote.error instanceof ApiError && quote.error.status === 422 ? quote.error.errors.destination?.[0] ?? null : null;
  const calculating = Boolean(quoteRequest) && (!settled || quote.isFetching);
  const priced: TransferBookingQuote | undefined = quoteRequest && settled && !quote.isFetching ? quote.data : undefined;
  const typedOnly = Boolean(dest) && !point;
  const routeLabel = selectedHub && dest ? tm("routeLabel", { from: hubName, to: dest }) : "";
  const distance = priced ? (unit === "km" ? priced.distance_km : priced.distance_km / KM_PER_MILE) : 0;
  const whatsappText = t("whatsappRequest", { from: hubName, to: dest || "…", date, vehicle: selectedVehicle?.name ?? "" });

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    const next: Record<string, string> = {};
    if (!dest) next.to = t("toRequired");
    if (!name.trim()) next.name = tb("required");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = tb("emailInvalid");
    if (phone.replace(/\D/g, "").length < 6) next.phone = tb("phoneInvalid");
    setErrors(next);
    setServerError(null);
    const first = Object.keys(next)[0];
    if (first) {
      document.getElementById(`${id}-${first}`)?.focus();
      return;
    }
    if (!quoteRequest || !priced) return;
    if (!nationality) {
      setServerError(tb("nationalityMissing"));
      return;
    }
    setSubmitting(true);
    try {
      const booking = await api.createTransferBooking(
        { quote: { ...quoteRequest, flight_number: flight.trim() || undefined }, lead: { name: name.trim(), email: email.trim(), phone: phone.trim() }, notes: notes.trim() || undefined, nationality_code: nationality },
        { locale },
      );
      router.push(booking.access_token ? `/booking/${booking.reference}?token=${encodeURIComponent(booking.access_token)}` : `/booking/${booking.reference}`);
    } catch (err) {
      setServerError(err instanceof ApiError && err.isValidation ? Object.values(err.errors).flat().join(" ") || err.message : tb("bookingError"));
      setSubmitting(false);
    }
  };

  const canPay = Boolean(priced) && !submitting;
  const continueButton = (className?: string) => (
    <Button type="button" variant="cta" size="lg" className={cn("w-full disabled:bg-ink-100 disabled:text-ink-500 disabled:opacity-100", className)} disabled={!canPay} loading={submitting} onClick={() => void submit()}>
      {tb("continue")}
    </Button>
  );

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_480px] [&>*]:min-w-0">
      {/* Your quote: first on mobile ("Route and quote"), sticky sidebar on desktop */}
      <aside className="flex flex-col gap-4 rounded-card border border-ink-100 bg-white p-4 shadow-card md:p-6 lg:sticky lg:top-28 lg:col-start-2 lg:row-start-1" aria-labelledby={`${id}-quote-title`} data-testid="transfer-quote">
        <h2 id={`${id}-quote-title`} className="font-display text-[24px] font-semibold leading-8 text-ink-900 md:text-[28px] md:leading-9">
          <span className="lg:hidden">{tb("quoteTitleMobile")}</span>
          <span className="max-lg:hidden">{tb("quoteTitle")}</span>
        </h2>
        {selectedHub && dest ? (
          <div className="flex flex-col gap-3">
            {/* Without a live Google map (no key or no coordinates yet): the schematic route of the design */}
            {!(HAS_GOOGLE_MAPS_KEY && hubPoint && point) && (
              <MapPlaceholder>
                <span className="absolute bottom-6 start-[12%] z-10 inline-flex items-center gap-1.5 rounded-pill border border-primary-700 bg-white py-1 pe-3 ps-1 text-xs font-medium text-ink-900">
                  <span className="grid size-5 place-items-center rounded-full bg-primary-700 text-white"><MapPin className="size-3" aria-hidden /></span>
                  {hubName}
                </span>
                <span className={cn("absolute end-[8%] top-5 z-10 inline-flex items-center gap-1.5 rounded-pill border bg-white py-1 pe-3 ps-1 text-xs font-medium text-ink-900", outside ? "border-error" : "border-cta-600")}>
                  <span className={cn("grid size-5 place-items-center rounded-full text-white", outside ? "bg-error" : "bg-cta-600")}><MapPin className="size-3" aria-hidden /></span>
                  {dest}
                </span>
                {!outside && <span aria-hidden className={cn("absolute bottom-9 end-[20%] start-[30%] top-10 rounded-se-md border-e-[3px] border-b-[3px]", calculating ? "border-primary-500/50" : "border-primary-700")} />}
                {outside && <span aria-hidden className="absolute -bottom-10 start-[22%] size-40 rounded-full border-2 border-dashed border-primary-700" />}
                {calculating && (
                  <span className="relative inline-flex items-center gap-2 rounded-pill bg-white px-3 py-1.5 text-sm text-ink-900 shadow-card">
                    <Loader2 className="size-4 animate-spin" aria-hidden /> {tb("calculatingRoute")}
                  </span>
                )}
              </MapPlaceholder>
            )}
            <RoutePreview origin={hubPoint} originName={hubName} destination={point} destinationName={dest} className="rounded-image" />
          </div>
        ) : (
          <MapPlaceholder>
            <span className="flex flex-col items-center gap-1 rounded-image bg-white px-4 py-3 text-center text-sm text-ink-900 shadow-card">
              <MapPin className="size-5 text-primary-700" aria-hidden />
              {tb("chooseDestination")}
            </span>
          </MapPlaceholder>
        )}

        <div aria-live="polite" className="flex flex-col gap-4">
          {outside ? (
            <>
              <p className="flex items-start gap-2 text-sm text-error" role="alert">
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {tb("outside")}
              </p>
              <a href={whatsappHref(whatsappText)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 font-medium text-primary-700 underline underline-offset-2 hover:no-underline">
                <MessageCircle className="size-4" aria-hidden /> {tb("customQuote")}
              </a>
            </>
          ) : calculating ? (
            <div className="flex flex-col gap-3" aria-busy>
              <div className="flex gap-3" aria-hidden>
                <span className="h-6 w-28 animate-pulse rounded-pill bg-ink-100" />
                <span className="h-6 w-20 animate-pulse rounded-pill bg-ink-100" />
              </div>
              {[60, 45, 50, 35].map((w) => (
                <span key={w} aria-hidden className="h-3.5 animate-pulse rounded-pill bg-ink-100" style={{ width: `${w}%` }} />
              ))}
              <p className="text-sm text-ink-700">{tb("calculatingPrice")}</p>
            </div>
          ) : priced ? (
            <>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-ink-900">
                <span className="inline-flex items-center gap-2 text-xl font-semibold">
                  <RouteIcon className="size-5" aria-hidden />
                  {Math.round(distance)} {unit === "km" ? "km" : "mi"}
                </span>
                <SegmentedUnit value={unit} onChange={setUnit} label={tb("unit")} />
                <span className="inline-flex items-center gap-2 text-xl font-semibold">
                  <Clock className="size-5" aria-hidden />
                  {tb("minutes", { minutes: priced.duration_minutes })}
                </span>
              </div>
              {priced.estimated && (
                <p className="flex items-start gap-2 text-sm text-ink-700">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden /> {tb("estimatedNote")}
                </p>
              )}
              <dl className="flex flex-col gap-2 border-y border-ink-100 py-4 text-sm text-ink-700">
                {priced.lines.map((line, i) => (
                  <div key={i} className="flex justify-between gap-4">
                    <dt>{line.type === "transfer" ? line.label : tb("extraLine", { label: line.label })}</dt>
                    <dd className="shrink-0 text-ink-900"><Price amount={line.total} /></dd>
                  </div>
                ))}
              </dl>
              <div className="flex items-start justify-between gap-4">
                <div className="flex flex-col gap-2">
                  <p className="text-xl font-semibold text-ink-900">{priced.estimated ? tb("estimatedTotal") : tb("total")}</p>
                  <CurrencyPicker label={tb("currency")} />
                </div>
                <p className="text-[32px] font-semibold leading-10 text-ink-900">
                  {priced.estimated && <span aria-hidden>≈ </span>}
                  <Price amount={priced.total} />
                </p>
              </div>
              <p className="flex items-center gap-2 text-xs text-ink-700">
                <Clock className="size-4" aria-hidden /> {tb("held")}
              </p>
            </>
          ) : quote.isError || (!catalog.live && dest) ? (
            <p className="text-sm text-error" role="alert">
              {t("error")}{" "}
              <a href={whatsappHref(whatsappText)} target="_blank" rel="noopener noreferrer" className="font-semibold underline">WhatsApp</a>
            </p>
          ) : (
            <p className="text-sm text-ink-700">{typedOnly ? t("unknownPlace") : tb("emptyText")}</p>
          )}
        </div>
        {serverError && (
          <p className="text-sm text-error max-lg:hidden" role="alert">{serverError}</p>
        )}
        {continueButton()}
      </aside>

      <form onSubmit={submit} noValidate className="flex flex-col gap-6 lg:col-start-1 lg:row-start-1" aria-label={tb("formLabel")}>
        <Step n={1} title={tb("routeTitle")} subtitle={tb("routeSubtitle")} id={`${id}-route`}>
          <div className="flex flex-col gap-1">
            <Combobox
              id={`${id}-from`}
              variant="field"
              label={tb("from")}
              icon={null}
              placeholder={groups.labels.fromPlaceholder}
              value={hubText}
              onInputChange={setHubText}
              onSelect={(option) => {
                if (option) {
                  setHub(option.value);
                  setDestination("");
                  setPoint(null);
                  setExtras([]);
                }
              }}
              groups={[groups.hubs(hubs)]}
              loadGroups={live ? groups.remote("transfer_from") : undefined}
              emptyText={groups.labels.noMatches}
              clearLabel={groups.labels.clear}
              loadingText={groups.labels.searching}
            />
            <p className="text-xs text-ink-700">{tb("departurePoints", { list: hubs.map((h) => h.name).join(", ") })}</p>
          </div>
          <div className="flex flex-col gap-1">
            <Combobox
              id={`${id}-to`}
              variant="field"
              label={tb("to")}
              icon={<Search aria-hidden />}
              placeholder={tb("toPlaceholder")}
              value={destination}
              onInputChange={(text) => {
                setDestination(text);
                setPoint(null);
                seq.current += 1;
                if (errors.to) setErrors((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => k !== "to")));
              }}
              onSelect={pickDestination}
              groups={toGroups}
              loadGroups={remotePlaces || googlePlaces.active ? loadDestinations : undefined}
              allowFreeText
              freeTextLabel={groups.labels.useTyped}
              invalid={Boolean(errors.to || outside)}
              describedBy={errors.to || outside ? `${id}-to-error` : undefined}
              emptyText={groups.labels.noMatches}
              clearLabel={groups.labels.clear}
              loadingText={groups.labels.searching}
            />
            {(errors.to || outside) && (
              <p id={`${id}-to-error`} className="flex items-center gap-1 text-sm text-error" role="alert">
                <AlertCircle className="size-4 shrink-0" aria-hidden /> {errors.to ?? tb("outsideField")}
              </p>
            )}
          </div>
          <SegmentedControl
            label={tb("tripType")}
            value={roundTrip}
            onChange={setRoundTrip}
            options={[
              { value: "one_way", label: tb("oneWay") },
              { value: "round_trip", label: tb("roundTrip") },
            ]}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("date")} htmlFor={`${id}-date`}>
              <Input id={`${id}-date`} type="date" value={date} min={minDate} onChange={(e) => setDate(e.target.value)} />
            </Field>
            <Field label={tb("time")} htmlFor={`${id}-time`}>
              <Select id={`${id}-time`} value={time} onChange={(e) => setTime(e.target.value)}>
                {TIMES.map((x) => <option key={x} value={x}>{x}</option>)}
              </Select>
            </Field>
            {roundTrip === "round_trip" && (
              <>
                <Field label={tb("returnDate")} htmlFor={`${id}-return-date`}>
                  <Input id={`${id}-return-date`} type="date" value={returnDate} min={date || minDate} onChange={(e) => setReturnDate(e.target.value)} />
                </Field>
                <Field label={tb("returnTime")} htmlFor={`${id}-return-time`}>
                  <Select id={`${id}-return-time`} value={returnTime} onChange={(e) => setReturnTime(e.target.value)}>
                    {TIMES.map((x) => <option key={x} value={x}>{x}</option>)}
                  </Select>
                </Field>
              </>
            )}
          </div>
          <p className="text-xs text-ink-700">{tb("roundTripHint")}</p>
        </Step>

        <Step n={2} title={tb("vehicleTitle")} subtitle={tb("vehicleSubtitle")} id={`${id}-vehicle`}>
          <ul className="-mx-1 flex snap-x gap-4 overflow-x-auto px-1 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0" role="radiogroup" aria-label={tb("vehicleTitle")}>
            {hubVehicles.map((v, i) => {
              const active = v.code === selectedVehicle?.code;
              const from = vehicleQuotes[i]?.data?.total;
              return (
                <li key={v.code} className="w-[264px] shrink-0 snap-start sm:w-auto">
                  <div className={cn("flex h-full flex-col gap-2 rounded-card border bg-white p-2 shadow-card transition-colors", active ? "border-2 border-primary-700 bg-primary-100" : "border-ink-100")}>
                    <div className="relative aspect-[264/150] overflow-hidden rounded-image bg-ink-100">
                      <AppImage src={v.image || "/images/airport.webp"} alt="" fill sizes="(min-width: 640px) 330px, 264px" className="object-cover" />
                    </div>
                    <div className="flex flex-1 flex-col gap-1 px-2 pb-2">
                      <h3 className="text-xl font-semibold text-ink-900">{v.name || t(`vehicles.${v.code as "sedan"}`)}</h3>
                      <p className="flex flex-wrap gap-x-3 text-xs text-ink-700">
                        {v.capacity != null && (
                          <span className="inline-flex items-center gap-1"><UsersRound className="size-3.5" aria-hidden />{tb("guests", { count: v.capacity })}</span>
                        )}
                        {v.luggage != null && (
                          <span className="inline-flex items-center gap-1"><Briefcase className="size-3.5" aria-hidden />{tb("bags", { count: v.luggage })}</span>
                        )}
                      </p>
                      <div className="mt-auto flex items-end justify-between gap-2 pt-1">
                        <div className="min-h-10">
                          {from != null && (
                            <>
                              <p className="text-xs text-ink-700">{tb("from_")}</p>
                              <Price amount={from} className="text-xl font-semibold text-ink-900" />
                            </>
                          )}
                        </div>
                        <button
                          type="button"
                          role="radio"
                          aria-checked={active}
                          aria-label={tb("selectVehicle", { name: v.name })}
                          onClick={() => setVehicle(v.code)}
                          className={cn(
                            "h-9 rounded-control px-3 text-sm font-semibold transition-colors",
                            active ? "bg-cta-600 text-white hover:bg-cta-700" : "border border-primary-700 text-primary-700 hover:bg-primary-100",
                          )}
                        >
                          {active ? tb("selected") : tb("select")}
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </Step>

        <Step n={3} title={tb("detailsTitle")} subtitle={tb("detailsSubtitle")} id={`${id}-details`}>
          <div className="grid gap-4 sm:grid-cols-2">
            <StepperRow label={tb("passengers")} helper={selectedVehicle?.capacity ? tb("seatsUpTo", { name: selectedVehicle.name, count: selectedVehicle.capacity }) : undefined}>
              <QuantityStepper value={Math.min(passengers, capacity)} onChange={setPassengers} min={1} max={capacity} label={tb("passengers")} decreaseLabel={tb("decrease", { label: tb("passengers") })} increaseLabel={tb("increase", { label: tb("passengers") })} />
            </StepperRow>
            <StepperRow label={tb("luggage")} helper={selectedVehicle?.luggage != null ? tb("luggageUpTo", { name: selectedVehicle.name, count: selectedVehicle.luggage }) : tb("luggageHelper")}>
              <QuantityStepper value={Math.min(luggage, luggageCap)} onChange={setLuggage} min={0} max={luggageCap} label={tb("luggage")} decreaseLabel={tb("decrease", { label: tb("luggage") })} increaseLabel={tb("increase", { label: tb("luggage") })} />
            </StepperRow>
          </div>
          {hubExtras.length > 0 && (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-xl font-semibold text-ink-900">{tb("extras")}</legend>
              {hubExtras.map((x) => {
                const checked = extras.includes(x.code);
                return (
                  <label key={x.code} className={cn("flex min-h-11 cursor-pointer items-center gap-3 rounded-control border px-3 py-2 text-ink-900", checked ? "border-primary-500 bg-primary-100" : "border-ink-100 bg-white")}>
                    <input type="checkbox" className="size-5 accent-primary-700" checked={checked} onChange={() => setExtras((list) => (checked ? list.filter((c) => c !== x.code) : [...list, x.code]))} />
                    <span className="flex-1">{x.label}</span>
                    <span className="text-xs text-ink-700">{x.price > 0 ? <>+<Price amount={x.price} /></> : tb("free")}</span>
                  </label>
                );
              })}
            </fieldset>
          )}
          <Field label={tb("flight")} htmlFor={`${id}-flight`}>
            <Input id={`${id}-flight`} value={flight} maxLength={20} placeholder={tb("flightPlaceholder")} onChange={(e) => setFlight(e.target.value)} />
          </Field>
          <Field label={tb("notes")} htmlFor={`${id}-notes`}>
            <Textarea id={`${id}-notes`} value={notes} rows={3} maxLength={2000} placeholder={tb("notesPlaceholder")} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          <h3 className="text-xl font-semibold text-ink-900">{tb("contactTitle")}</h3>
          <Field label={tb("name")} htmlFor={`${id}-name`} error={errors.name} required>
            <Input id={`${id}-name`} autoComplete="name" value={name} placeholder={tb("namePlaceholder")} invalid={Boolean(errors.name)} aria-describedby={errors.name ? `${id}-name-error` : undefined} onChange={(e) => setName(e.target.value)} />
          </Field>
          <div className="grid gap-4">
            <Field label={tb("email")} htmlFor={`${id}-email`} error={errors.email} required>
              <div className="relative">
                <Mail className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-ink-500" aria-hidden />
                <Input id={`${id}-email`} type="email" autoComplete="email" value={email} placeholder="name@example.com" className="ps-11" invalid={Boolean(errors.email)} aria-describedby={errors.email ? `${id}-email-error` : undefined} onChange={(e) => setEmail(e.target.value)} />
              </div>
            </Field>
            <Field label={tb("phone")} htmlFor={`${id}-phone`} error={errors.phone} required>
              <PhoneField id={`${id}-phone`} codeLabel={tb("phoneCode")} invalid={Boolean(errors.phone)} describedBy={errors.phone ? `${id}-phone-error` : undefined} onChange={setPhone} />
            </Field>
          </div>
        </Step>
      </form>

      {/* Mobile: total + Continue to payment stay in reach */}
      {priced && (
        <div className="fixed inset-x-0 bottom-0 z-30 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-ink-100 bg-white px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_24px_rgb(7_10_57/0.08)] lg:hidden">
          <div>
            <p className="text-xs text-ink-700">{priced.estimated ? tb("estimatedTotal") : tb("total")}</p>
            <Price amount={priced.total} className="text-2xl font-semibold text-ink-900" />
            <p className="text-xs text-ink-700">{[selectedVehicle?.name, `${Math.round(distance)} ${unit}`, tb("minutes", { minutes: priced.duration_minutes })].filter(Boolean).join(", ")}</p>
          </div>
          {continueButton("w-auto")}
          {/* The quote card holding the desktop error is off-screen on mobile, next to this button is where the user looks. */}
          {serverError && <p className="w-full text-sm text-error" role="alert">{serverError}</p>}
        </div>
      )}
      {routeLabel && <span className="sr-only">{routeLabel}</span>}
    </div>
  );
}

function Step({ n, title, subtitle, id, children }: { n: number; title: string; subtitle: string; id: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-card border border-ink-100 bg-white p-4 shadow-card md:p-6" aria-labelledby={id}>
      <div className="flex items-start gap-3">
        <span className="mt-1 grid size-8 shrink-0 place-items-center rounded-full bg-primary-700 text-sm font-semibold text-white" aria-hidden>{n}</span>
        <div>
          <h2 id={id} className="font-display text-[24px] font-semibold leading-8 text-ink-900 md:text-[28px] md:leading-9">{title}</h2>
          <p className="text-sm text-ink-700">{subtitle}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function StepperRow({ label, helper, children }: { label: string; helper?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-control border border-ink-100 bg-white px-4 py-3">
      <div>
        <p className="text-ink-900">{label}</p>
        {helper && <p className="text-xs text-ink-700">{helper}</p>}
      </div>
      {children}
    </div>
  );
}

function MapPlaceholder({ children }: { children: ReactNode }) {
  return (
    <div
      className="relative grid h-48 place-items-center overflow-hidden rounded-image bg-primary-100 md:h-56"
      style={{ backgroundImage: "linear-gradient(#fff 3px, transparent 3px), linear-gradient(90deg, #fff 3px, transparent 3px)", backgroundSize: "33.3% 50%" }}
    >
      {children}
    </div>
  );
}

function SegmentedUnit({ value, onChange, label }: { value: "km" | "mi"; onChange: (v: "km" | "mi") => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-pill border border-ink-300 p-0.5 text-xs font-semibold">
      {(["km", "mi"] as const).map((u) => (
        <button key={u} type="button" role="radio" aria-checked={value === u} onClick={() => onChange(u)} className={cn("min-h-6 rounded-pill px-3", value === u ? "bg-primary-700 text-white" : "text-ink-700")}>
          {u}
        </button>
      ))}
    </div>
  );
}

function CurrencyPicker({ label }: { label: string }) {
  const { currency, currencies, setCurrency } = useCurrency();
  if (currencies.length < 2) return null;
  return (
    <div className="w-32">
      <Select aria-label={label} appearance="pill" size="sm" value={currency} onChange={(e) => setCurrency(e.target.value as CurrencyCode)}>
        {currencies.map((c) => (
          <option key={c.code} value={c.code}>{`${c.code} ${c.symbol}`}</option>
        ))}
      </Select>
    </div>
  );
}
