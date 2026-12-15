"use client";

import { DIAL_CODES } from "@/lib/dial-codes";
import { useNationality } from "@/lib/nationality";
import { useLocale } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { Input, Select } from "./Field";

function splitPhone(value: string, preferred?: string | null): { country: string | null; number: string } {
  const m = value.match(/^\+(\d+) (.+)$/);
  if (!m) return { country: null, number: value };
  // Several countries share a code (+1, +7): prefer the client's own.
  const country = preferred && DIAL_CODES[preferred] === m[1] ? preferred : Object.keys(DIAL_CODES).find((c) => DIAL_CODES[c] === m[1]);
  return country ? { country, number: m[2] } : { country: null, number: value };
}

/**
 * Phone with the country code split out: the code follows the visitor's nationality until they pick
 * another one, and the field reports the full international number ("+20 100 123 4567").
 */
export function PhoneField({
  id,
  onChange,
  onBlur,
  invalid,
  describedBy,
  codeLabel,
  country: countryProp,
  defaultValue,
}: {
  id: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  invalid?: boolean;
  describedBy?: string;
  /** Accessible name of the code dropdown, e.g. "Country code". */
  codeLabel: string;
  /** Whose phone it is, when not the visitor's (ISO-2): sets the starting country code. */
  country?: string | null;
  /** Full international number to start from. */
  defaultValue?: string;
}) {
  const { code: own, data } = useNationality();
  const nationality = countryProp ?? own;
  // "+39 333…" goes back into its two parts: the country code and the local number.
  const start = splitPhone(defaultValue ?? "", nationality);
  const [picked, setPicked] = useState<string | null>(start.country);
  const [number, setNumber] = useState(start.number);
  const country = picked ?? (nationality && DIAL_CODES[nationality] ? nationality : "IT");
  const dial = DIAL_CODES[country];

  const locale = useLocale();
  const names = useMemo(() => new Map((data?.countries ?? []).map((c) => [c.code, c.name])), [data]);
  const options = useMemo(
    () => {
      const regions = new Intl.DisplayNames([locale], { type: "region" });
      return Object.keys(DIAL_CODES).map((c) => ({ code: c, name: names.get(c) ?? regions.of(c) ?? c })).sort((a, b) => a.name.localeCompare(b.name));
    },
    [names, locale],
  );

  // A pasted "+…" number keeps its own code; otherwise the trunk 0 is dropped ("0100…" → "+20 100…").
  const full = (n: string) => (n.trim().startsWith("+") ? n.trim() : n.trim() ? `+${dial} ${n.trim().replace(/^0+/, "")}` : "");

  // Re-report the full number when the code changes under a typed number (nationality arrived or changed).
  const report = useRef(onChange);
  useEffect(() => {
    report.current = onChange;
  });
  useEffect(() => {
    if (number) report.current(full(number));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dial]);

  return (
    <div className="flex gap-2">
      <div className="w-[128px] shrink-0">
        <Select
          id={`${id}-code`}
          aria-label={codeLabel}
          value={country}
          invalid={invalid}
          searchable
          menuMinWidth={280}
          autoComplete="tel-country-code"
          renderValue={(o) => `${o.value} +${DIAL_CODES[o.value]}`}
          onChange={(e) => setPicked(e.target.value)}
        >
          {options.map((o) => (
            <option key={o.code} value={o.code}>
              {`${o.name} (+${DIAL_CODES[o.code]})`}
            </option>
          ))}
        </Select>
      </div>
      <Input
        id={id}
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        placeholder="100 123 4567"
        invalid={invalid}
        aria-describedby={describedBy}
        value={number}
        onBlur={onBlur}
        onChange={(e) => {
          setNumber(e.target.value);
          onChange(full(e.target.value));
        }}
      />
    </div>
  );
}
