// Self-check of the customer list parser: node lib/customer-list.check.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const js = ts.transpileModule(readFileSync(new URL("./customer-list.ts", import.meta.url), "utf8"), { compilerOptions: { module: "ESNext", target: "ES2022" } }).outputText;
const { parseCustomerList } = await import(`data:text/javascript;base64,${Buffer.from(js).toString("base64")}`);
const countries = [{ code: "IT", name: "Italy" }, { code: "EG", name: "Egypt" }];

// Cells copied from a spreadsheet, without a header.
assert.deepEqual(parseCustomerList("Marco\tRossi\tItaly\tYA1\t+39 333\tm@x.it\nMona\tHassan\tEG\n", countries), [
  { first_name: "Marco", last_name: "Rossi", nationality: "IT", passport_number: "YA1", phone: "+39 333", email: "m@x.it" },
  { first_name: "Mona", last_name: "Hassan", nationality: "EG", passport_number: "", phone: "", email: "" },
]);

// A CSV file with its own column order, quotes and an unknown country.
const [a, b] = parseCustomerList('﻿Surname;Name;Passport no.;Nationality\r\n"De; Luca";Anna;P1;italy\r\nSmith;John;P2;Narnia\r\n', countries);
assert.deepEqual([a.first_name, a.last_name, a.passport_number, a.nationality], ["Anna", "De; Luca", "P1", "IT"]);
assert.deepEqual([b.first_name, b.last_name, b.nationality], ["John", "Smith", ""]);
assert.deepEqual(parseCustomerList("  \n", countries), []);
console.log("customer list parser: ok");
