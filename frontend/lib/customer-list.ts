/** One customer read from a pasted or uploaded list; missing cells are empty strings. */
export interface ListedCustomer {
  first_name: string;
  last_name: string;
  /** ISO-2, or "" when the country is not recognised. */
  nationality: string;
  passport_number: string;
  phone: string;
  email: string;
}

const COLUMNS = ["first_name", "last_name", "nationality", "passport_number", "phone", "email"] as const;
type Column = (typeof COLUMNS)[number];

/** Header words (English and Italian). Surname before name: "surname" contains "name". */
const HEADERS: [RegExp, Column][] = [
  [/surname|last|family|cognome/i, "last_name"],
  [/first|given|^name$|^nome$/i, "first_name"],
  [/nation|country|nazional|paese/i, "nationality"],
  [/passport|passaporto|document/i, "passport_number"],
  [/phone|mobile|whatsapp|telefono|cell/i, "phone"],
  [/mail/i, "email"],
];

/** Cells of one line; "quoted, cells" keep their delimiter. */
function cells(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') cell += line[++i];
      else quoted = !quoted;
    } else if (ch === delimiter && !quoted) {
      out.push(cell.trim());
      cell = "";
    } else cell += ch;
  }
  return [...out, cell.trim()];
}

/**
 * Customers from cells copied out of Excel / Google Sheets (tabs) or a CSV file (commas or semicolons). A header row
 * decides the columns; without one they are first name, last name, nationality, passport, phone, email.
 */
export function parseCustomerList(text: string, countries: { code: string; name: string }[]): ListedCustomer[] {
  const lines = text.replace(/^﻿/, "").split(/\r\n|\r|\n/).filter((l) => l.trim());
  if (!lines.length) return [];
  const delimiter = ["\t", ";", ","].find((d) => lines[0].includes(d)) ?? "\t";
  const rows = lines.map((l) => cells(l, delimiter));
  const header = rows[0].map((c) => HEADERS.find(([re]) => re.test(c))?.[1] ?? null);
  const hasHeader = header.includes("first_name") && header.includes("last_name");
  const columns: (Column | null)[] = hasHeader ? header : [...COLUMNS];
  const codeOf = new Map(countries.flatMap((c) => [[c.code.toLowerCase(), c.code], [c.name.toLowerCase(), c.code]] as [string, string][]));

  return rows.slice(hasHeader ? 1 : 0).map((row) => {
    const customer: ListedCustomer = { first_name: "", last_name: "", nationality: "", passport_number: "", phone: "", email: "" };
    columns.forEach((column, i) => {
      if (column) customer[column] = row[i] ?? "";
    });
    customer.nationality = codeOf.get(customer.nationality.toLowerCase()) ?? "";
    return customer;
  });
}
