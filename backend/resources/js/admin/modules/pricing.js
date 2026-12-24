/**
 * Pricing workspace of trips, packages, rooms, cabins and transfer routes: one grid of nationalities × prices, switched
 * by season. It sits inside the product's form and posts as one JSON field (SeasonPricesRequest), so it is saved,
 * validated and checked together with the product.
 *
 * Columns: the form's enabled [data-price-field] inputs. Each holds the all-year price for everyone, and is edited
 * through the "Everyone" cell. Everything else lives in `state`:
 *   base:    { groupId: { field: price } }
 *   seasons: [{ en, it, from, to, yearly, active, rows: { all | groupId: { id, prices: { field: price } } } }]
 * The server keeps one season row per nationality; here the rows with the same name and dates are one season.
 */
import { request, escapeHtml } from './http.js';
import { toast } from './toast.js';

const COLOURS = ['#ee8431', '#c0550a', '#4b45b8', '#2c74b3', '#1f8f5f', '#b2540f', '#3a49b0', '#8a3d7c'];
const BAND_COLOURS = ['#1f8f5f', '#3a49b0', '#ee8431', '#8a3d7c', '#2c74b3', '#b2540f'];
const ORDINALS = { 1: '1st child', 2: '2nd child', 3: '3rd child', 4: '4th child' };
const DAY = 86400000;

const number = (value) => (value === null || value === undefined || value === '' || !Number.isFinite(Number(value)) ? null : Number(value));
const fixed = (value) => (value === null ? '' : value.toFixed(2));
const parseDate = (value) => (/^\d{4}-\d{2}-\d{2}$/.test(value ?? '') ? Date.parse(`${value}T00:00:00Z`) : null);
const shortDate = (value) => (parseDate(value) ? new Date(parseDate(value)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : '…');
const shiftYears = (value, years) => {
    const date = new Date(parseDate(value));
    date.setUTCFullYear(date.getUTCFullYear() + years);

    return date.toISOString().slice(0, 10);
};

/** Date ranges of a season inside a window; a yearly one repeats with the years. */
function occurrences(season, windowStart, windowEnd) {
    const from = parseDate(season.from);
    const to = parseDate(season.to);

    if (from === null || to === null || to < from) {
        return [];
    }

    const shifts = season.yearly ? [-1, 0, 1].map((offset) => new Date(windowStart).getUTCFullYear() - new Date(from).getUTCFullYear() + offset) : [0];

    return shifts
        .map((years) => [parseDate(shiftYears(season.from, years)), parseDate(shiftYears(season.to, years))])
        .filter(([a, b]) => b >= windowStart && a <= windowEnd);
}

/** Prices of a saved season row or base row as { field: number }. */
function pricesOf(row) {
    const prices = {};

    ['adult_price', 'child_price', 'price_per_night', 'price'].forEach((field) => number(row[field]) !== null && (prices[field] = number(row[field])));
    ['tier_prices', 'unit_prices'].forEach((field) => Object.entries(row[field] ?? {}).forEach(([key, price]) => number(price) !== null && (prices[`${field}.${key}`] = number(price))));

    return prices;
}

/** The reverse of pricesOf(), for the columns that still exist. */
function rowOf(prices, fields) {
    const row = {};

    Object.entries(prices).filter(([field, price]) => price !== null && fields.has(field)).forEach(([field, price]) => {
        const [name, key] = field.split('.');

        if (key) {
            (row[name] ??= {})[key] = price;
        } else {
            row[name] = price;
        }
    });

    return row;
}

/** Age ranges of the children card, as they are on screen. */
export function readBands(root = document) {
    const policy = root.querySelector('[data-child-policy]');
    const fields = policy?.querySelector('#child-policy-fields');

    // Switched off: rooms still show their accommodation's ranges, other products have none.
    if (!policy || (fields.disabled && fields.closest('[data-show-when]'))) {
        return null;
    }

    const adultFrom = number(policy.querySelector('[name="adult_from_age"]').value) ?? 12;
    const youngest = number(policy.querySelector('[name="min_child_age"]').value) ?? 0;
    const bands = [...policy.querySelectorAll('[data-band]')].map((row, index) => {
        const min = number(row.querySelector('[data-band-min]').value);
        // The field shows "3.99" (up to the day before the 4th birthday); the range itself is whole years.
        const rawMax = number(row.querySelector('[data-band-max]').value);
        const max = rawMax === null ? null : Math.floor(rawMax);
        const position = row.querySelector('[data-band-position]').value;

        return {
            row, min, max, position,
            type: row.querySelector('[data-band-type]').value,
            value: number(row.querySelector('[data-band-value]').value),
            colour: BAND_COLOURS[index % BAND_COLOURS.length],
            key: `${min}-${max}${position ? `#${position}` : ''}`,
            label: `${position ? `${ORDINALS[position]} ` : ''}${min}–${max}`,
        };
    }).filter((band) => band.min !== null && band.max !== null && band.max >= band.min);
    const everyAge = Array.from({ length: Math.max(0, adultFrom - youngest) }, (_, index) => youngest + index)
        .every((age) => bands.some((band) => !band.position && age >= band.min && age <= band.max));

    return { adultFrom, bands, covered: everyAge, everyAge: everyAge && policy.querySelector('[name="max_discounted_children"]').value === '' };
}

function childPrice(band, adult) {
    const value = band.value ?? 0;
    const price = { free: 0, fixed_price: value, percent: adult * (1 - value / 100), fixed_amount: adult - value }[band.type];

    return Math.max(0, Math.round(price * 100) / 100);
}

/** Row of numbered boxes (ages or people), coloured by range. */
function ruler(from, to, colourOf) {
    const boxes = [];

    for (let value = from; value <= to; value++) {
        const colour = colourOf(value);
        boxes.push(`<span class="grid h-8 min-w-0 flex-1 place-items-center rounded-md text-xs font-semibold ${colour ? 'text-white' : 'bg-ink-100 text-ink-500'}" ${colour ? `style="background:${colour}"` : ''}>${value}</span>`);
    }

    return `<div class="flex gap-0.5 sm:gap-1">${boxes.join('')}</div>`;
}

/** Children card: ruler, dots and units of the value fields. */
function renderPolicy(symbol) {
    const policy = document.querySelector('[data-child-policy]');

    if (!policy) {
        return;
    }

    policy.querySelectorAll('[data-band]').forEach((row) => {
        const type = row.querySelector('[data-band-type]').value;
        row.querySelector('[data-band-value-box]').hidden = type === 'free';
        row.querySelector('[data-band-unit]').textContent = type === 'percent' ? '%' : symbol;
        row.querySelector('[data-band-dot]').style.background = '';
    });

    const { adultFrom = 12, bands = [], covered = true } = readBands() ?? {};
    bands.forEach((band) => (band.row.querySelector('[data-band-dot]').style.background = band.colour));
    policy.querySelector('[data-age-ruler]').innerHTML = `${ruler(0, 17, (age) => (age < adultFrom ? bands.find((band) => age >= band.min && age <= band.max)?.colour : null))}
        <p class="mt-2 text-xs text-ink-500">From ${adultFrom} they pay as adults.${bands.length && !covered ? ' Grey ages below that pay the child price.' : ''}</p>`;
}

class PricingWorkspace {
    constructor(root) {
        this.root = root;
        this.form = root.closest('form');
        this.config = JSON.parse(root.querySelector('[data-pricing-config]').textContent);
        this.errors = this.config.errors;
        this.json = root.querySelector('[data-pricing-json]');
        this.current = null;
        this.bandKeys = new WeakMap();
        this.load(this.config.old ?? { base: this.config.base, seasons: this.config.seasons });

        this.form.addEventListener('input', (event) => this.onInput(event));
        this.form.addEventListener('change', (event) => this.onInput(event));
        this.form.addEventListener('repeater:change', () => this.refresh());
        root.addEventListener('click', (event) => this.onClick(event));
        this.setupCheck();
        this.refresh();
    }

    get symbol() {
        return (this.form.querySelector('[name="price_currency"]')?.value ?? this.root.dataset.currency) === 'USD' ? '$' : '€';
    }

    get season() {
        return this.current === null ? null : this.seasons[this.current];
    }

    value(name) {
        const input = [...this.form.querySelectorAll(`[name="${name}"]`)].find((field) => (field.type === 'radio' ? field.checked : field.type !== 'hidden'));

        return input?.type === 'checkbox' ? input.checked : (input?.value ?? null);
    }

    load({ base, seasons }) {
        this.seasons = [];
        // Saved base rows are already keyed by field; rows posted back after an error are nested.
        this.base = Object.fromEntries(Object.entries(base ?? {}).map(([group, row]) => [group, Object.keys(row).some((key) => key.includes('.')) ? { ...row } : pricesOf(row)]));
        // Season row number in the posted list => season, to show the server's messages on the right tab.
        this.rowSeason = [];

        (seasons ?? []).forEach((row) => {
            const who = row.nationality_group_id ? String(row.nationality_group_id) : 'all';
            const details = {
                en: row.name?.en ?? '', it: row.name?.it ?? '', from: row.starts_on ?? '', to: row.ends_on ?? '',
                yearly: Boolean(row.recurring_yearly), active: Boolean(row.is_active),
            };
            let season = this.seasons.find((item) => !item.rows[who] && Object.keys(details).every((key) => item[key] === details[key]));

            if (!season) {
                season = { ...details, rows: {} };
                this.seasons.push(season);
            }

            season.rows[who] = { id: row.id ?? null, prices: pricesOf(row) };
            this.rowSeason.push(season);
        });

        this.seasons.sort((a, b) => a.from.localeCompare(b.from));
        this.seasons.forEach((season, index) => {
            season.colour = COLOURS[index % COLOURS.length];
        });

        Object.entries(this.errors).forEach(([key, message]) => {
            const season = this.rowSeason[Number(key.match(/^seasons\.(\d+)/)?.[1])];

            if (season) {
                season.error ??= message;
                this.current ??= this.seasons.indexOf(season);
            }
        });
    }

    /** Price inputs of the form that are in use now. */
    columns() {
        const perUnit = this.value('pricing_mode') === 'per_unit';
        const sizes = this.root.ownerDocument.querySelectorAll('[data-sizes]:not([disabled]) [data-tier]').length > 0;
        const isTrip = this.form.querySelector('[data-private-sizes]') !== null;
        const children = readBands();

        return [...this.form.querySelectorAll('[data-price-field]')].filter((input) => {
            const field = input.dataset.priceField;

            if (input.disabled || input.closest('fieldset[disabled]')) {
                return false;
            }

            if (field === 'child_price' && children?.everyAge) {
                return false;
            }

            if (!isTrip) {
                return true;
            }

            return field.startsWith('unit_prices.') ? perUnit
                : !perUnit && (field.startsWith('tier_prices.') ? this.value('private_enabled') : this.value('group_enabled') || !sizes);
        }).map((input) => {
            const field = input.dataset.priceField;
            const unit = input.closest('[data-unit]');
            const tier = input.closest('[data-tier]');
            const min = tier?.querySelector('[data-tier-min]').value;
            const max = tier?.querySelector('[data-tier-max]').value;

            return {
                field, input, tier,
                label: unit ? unit.querySelector('[data-unit-name]').value || 'New unit' : tier ? PricingWorkspace.sizeLabel(min, max) : input.dataset.label,
                section: unit ? 'Units' : tier ? 'Private bookings, by party size' : input.dataset.section ? (this.value('group_enabled') ? 'Group bookings' : 'Standard price') : null,
            };
        });
    }

    static sizeLabel(min, max) {
        if (!min) {
            return 'New size';
        }

        return max === '' ? `${min}+ people` : min === max ? `${min} ${min === '1' ? 'person' : 'people'}` : `${min}–${max} people`;
    }

    /** Own price of a cell in a season (null = all year); null when it is inherited. */
    own(who, column, season = this.season) {
        if (season) {
            return season.rows[who]?.prices[column.field] ?? null;
        }

        return who === 'all' ? number(column.input.value) : this.base[who]?.[column.field] ?? null;
    }

    /** Price a customer pays, in the order of the server's PriceResolver. */
    effective(who, column, season = this.season) {
        return (season ? this.own(who, column, season) ?? this.own('all', column, season) : null) ?? this.own(who, column, null) ?? this.own('all', column, null);
    }

    set(who, column, price) {
        if (this.season) {
            (this.season.rows[who] ??= { id: null, prices: {} }).prices[column.field] = price;
        } else if (who === 'all') {
            column.input.value = fixed(price);
        } else {
            (this.base[who] ??= {})[column.field] = price;
        }
    }

    refresh() {
        this.syncTiers();
        renderPolicy(this.symbol);
        this.renderTimeline();
        this.renderTabs();
        this.renderDetails();
        this.renderGrid();
        this.renderSizes();
        this.renderTools();
        this.serialise();
    }

    serialise() {
        const fields = new Set([...this.form.querySelectorAll('[data-price-field]')].filter((input) => !input.closest('fieldset[disabled]')).map((input) => input.dataset.priceField));

        this.json.value = JSON.stringify({
            base: Object.fromEntries(Object.entries(this.base).map(([group, prices]) => [group, rowOf(prices, fields)])),
            seasons: this.seasons.flatMap((season) => {
                const rows = Object.entries(season.rows)
                    .map(([who, { id, prices }]) => ({ id, nationality_group_id: who === 'all' ? null : Number(who), ...rowOf(prices, fields) }))
                    .filter((row) => Object.keys(row).length > 2);

                // A season without prices yet is kept as one row for everyone.
                return (rows.length ? rows : [{ id: season.rows.all?.id ?? null, nationality_group_id: null }]).map((row) => ({
                    ...row, name: { en: season.en, it: season.it }, starts_on: season.from, ends_on: season.to, recurring_yearly: season.yearly, is_active: season.active,
                }));
            }),
        });
    }

    /** Another active season with a price for the same nationality on the same day. */
    clash(season) {
        const from = parseDate(season.from);

        if (!season.active || from === null) {
            return null;
        }

        const people = (item) => Object.keys(item.rows).filter((who) => Object.values(item.rows[who].prices).some((price) => price !== null));
        const window = [from - 366 * DAY, from + 731 * DAY];

        return this.seasons.find((other) => other !== season && other.active && people(other).some((who) => people(season).includes(who))
            && occurrences(season, ...window).some(([a, b]) => occurrences(other, ...window).some(([c, d]) => a <= d && c <= b))) ?? null;
    }

    problem(season) {
        if (season.error) {
            return season.error;
        }

        if (season.from && season.to && season.to < season.from) {
            return 'The last day is before the first day.';
        }

        const other = this.clash(season);

        return other ? `Overlaps “${other.en || 'another season'}”. Change the dates of one of them.` : null;
    }

    renderTimeline() {
        const today = new Date();
        const start = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1);
        const end = Date.UTC(today.getUTCFullYear() + 1, today.getUTCMonth(), 0);
        const span = end - start + DAY;
        const segments = this.seasons.filter((season) => season.active).flatMap((season) => occurrences(season, start, end).map(([a, b]) => {
            const left = Math.max(a, start);

            return `<span class="absolute inset-y-0 rounded-pill" title="${escapeHtml(season.en)}" style="left:${((left - start) / span) * 100}%;width:${((Math.min(b, end) - left + DAY) / span) * 100}%;background:${season.colour}"></span>`;
        }));
        const months = Array.from({ length: 12 }, (_, index) => `<span class="flex-1 text-center">${new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + index, 1)).toLocaleString('en-GB', { month: 'short', timeZone: 'UTC' })}</span>`);

        this.root.querySelector('[data-season-timeline]').innerHTML = `<div class="relative h-3 overflow-hidden rounded-pill bg-ink-100">${segments.join('')}</div><div class="mt-1.5 flex text-[11px] text-ink-500">${months.join('')}</div>`;
    }

    renderTabs() {
        const tab = (index, name, text, colour, problem) => {
            const on = this.current === index;

            return `<button type="button" data-season="${index ?? ''}" aria-pressed="${on}" class="flex min-h-14 shrink-0 items-center gap-2.5 rounded-image border px-4 text-left ${on ? 'border-primary-700 bg-primary-700 text-white' : problem ? 'border-error bg-white' : 'border-ink-300 bg-white hover:bg-ink-100'}">
                <span class="size-3 shrink-0 rounded-full ${on ? 'ring-2 ring-white' : ''}" style="background:${colour}"></span>
                <span><span class="block text-sm font-semibold whitespace-nowrap">${escapeHtml(name)}</span><span class="block text-xs whitespace-nowrap ${on ? 'text-white/75' : problem ? 'text-error' : 'text-ink-500'}">${problem ? 'Needs a fix' : escapeHtml(text)}</span></span>
            </button>`;
        };

        this.root.querySelector('[data-season-tabs]').innerHTML = [
            tab(null, 'All year', 'Outside every season', '#cbcee0', false),
            ...this.seasons.map((season, index) => tab(index, season.en || 'New season', season.active ? `${shortDate(season.from)} – ${shortDate(season.to)}` : 'Switched off', season.colour, this.problem(season) !== null)),
            '<button type="button" data-season-add class="flex min-h-14 shrink-0 items-center rounded-image border border-dashed border-primary-500 px-4 text-sm font-semibold whitespace-nowrap text-primary-700 hover:bg-primary-100">+ Add season</button>',
        ].join('');
    }

    renderDetails() {
        const panel = this.root.querySelector('[data-season-details]');
        const season = this.season;
        panel.hidden = season === null;

        if (season === null) {
            return;
        }

        panel.querySelectorAll('[data-season-input]').forEach((input) => {
            const value = season[input.dataset.seasonInput];

            if (input.type === 'checkbox') {
                input.checked = value;
            } else if (input._flatpickr) {
                input._flatpickr.setDate(value || null, false);
            } else if (input.value !== value) {
                input.value = value;
            }
        });
        this.renderProblem();
    }

    renderProblem() {
        const message = this.season && this.problem(this.season);
        const box = this.root.querySelector('[data-season-problem]');
        box.hidden = !message;
        box.querySelector('span').textContent = message ?? '';
    }

    renderGrid() {
        this.cols = this.columns();
        const children = readBands();
        const sections = [];
        this.cols.forEach((column, index) => {
            column.starts = index > 0 && column.section !== this.cols[index - 1].section;
            // Children prices follow the last standard column; party sizes show theirs under each price.
            const main = ['adult_price', 'price_per_night'].includes(column.field);
            column.children = main && children?.bands.length ? children.bands : null;
            const size = column.children ? 2 : 1;

            if (sections.at(-1)?.name === column.section) {
                sections.at(-1).size += size;
            } else {
                sections.push({ name: column.section, size });
            }
        });

        const named = sections.some((section) => section.name);
        const sectionRow = this.root.querySelector('[data-grid-sections]');
        sectionRow.hidden = !named;
        sectionRow.innerHTML = `<td></td>${sections.map(({ name, size }) => `<th scope="colgroup" colspan="${size}"><span class="${name?.startsWith('Private') || name === 'Units' ? 'bg-brand-100 text-brand-700' : 'bg-primary-100 text-primary-700'}">${escapeHtml(name ?? '')}</span></th>`).join('')}`;
        this.root.querySelector('[data-grid-head]').innerHTML = `<th scope="col"><span class="sr-only">Nationality</span></th>${this.cols.map((column) => `<th scope="col">${escapeHtml(column.label)}${this.note(column, children)}</th>${column.children ? `<th scope="col">Children<small>${this.perRoom() ? 'added per night' : 'by age'}</small></th>` : ''}`).join('')}`;
        this.root.querySelector('[data-grid-caption]').textContent = `Prices: ${this.season ? this.season.en || 'New season' : 'All year'}`;
        this.root.querySelector('.price-grid').hidden = this.cols.length === 0;
        this.root.querySelector('[data-grid-empty]').hidden = this.cols.length > 0;

        this.root.querySelectorAll('tr[data-who]').forEach((row) => {
            row.querySelectorAll('td').forEach((cell) => cell.remove());
            const who = row.dataset.who;
            const name = row.querySelector('th .font-semibold').textContent.trim();
            row.insertAdjacentHTML('beforeend', this.cols.map((column, index) => `<td data-label="${escapeHtml(column.label)}">
                <span class="relative block"><input type="number" min="0" step="0.01" inputmode="decimal" data-cell="${index}" aria-label="${escapeHtml(`${name}, ${column.label}`)}" value="${fixed(this.own(who, column))}" class="form-control pr-7 ${this.cellError(who, column) ? 'is-invalid' : ''}"><span class="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-ink-500">${this.symbol}</span></span>
                ${column.tier && children?.bands.length ? '<small data-children></small>' : ''}</td>
                ${column.children ? `<td data-label="Children" class="is-children" data-children="${index}"></td>` : ''}`).join(''));
        });

        const error = Object.entries(this.errors).find(([key]) => key.startsWith('base.'))?.[1];
        const box = this.root.querySelector('[data-grid-error]');
        box.hidden = !error;
        box.textContent = error ?? '';
        this.renderInherited();
    }

    note(column, children) {
        const text = column.tier ? 'per person' : column.field === 'child_price' ? (children?.bands.length ? 'other ages' : 'every age') : column.field === 'adult_price' && children ? `${children.adultFrom} years +` : '';

        return text && `<small>${text}</small>`;
    }

    cellError(who, column) {
        if (who === 'all' && this.season === null) {
            return column.input.hasAttribute('data-invalid') && column.input.value === '';
        }

        return this.season === null && `base.${who}.${column.field}` in this.errors;
    }

    perRoom() {
        return this.value('pricing_mode') === 'per_room';
    }

    /** Grey inherited prices and the children prices, after any price changed. */
    renderInherited() {
        const bands = readBands()?.bands ?? [];
        // A child in a room priced per room pays by one adult's share of the price.
        const share = this.perRoom() ? Math.max(1, number(this.form.querySelector('[name="max_adults"]')?.value) ?? 1) : 1;

        this.root.querySelectorAll('tr[data-who]').forEach((row) => {
            const who = row.dataset.who;
            this.cols.forEach((column, index) => {
                const input = row.querySelector(`[data-cell="${index}"]`);
                const price = this.effective(who, column);
                input.placeholder = price === null ? '—' : fixed(price);
                const cell = column.tier ? input.closest('td').querySelector('[data-children]') : row.querySelector(`[data-children="${index}"]`);

                if (!cell) {
                    return;
                }

                const own = column.tier ? this.tierPrices.get(column.tier) ?? {} : {};
                cell.innerHTML = price === null ? '' : bands.filter((band) => !column.tier || band.type !== 'free').map((band) => {
                    const value = number(own[band.key]) ?? childPrice(band, price / share);

                    return `<span class="block whitespace-nowrap"><span class="text-ink-500">${escapeHtml(band.label)}</span> <b class="font-semibold ${value === 0 ? 'text-success' : ''}">${value === 0 ? 'Free' : this.symbol + fixed(value)}</b></span>`;
                }).join('');
            });
        });
    }

    /** Party sizes: own child prices per age range, following edits of the ranges. */
    syncTiers() {
        this.tierPrices ??= new WeakMap();
        const bands = (readBands()?.bands ?? []);
        const renamed = {};

        bands.forEach((band) => {
            const before = this.bandKeys.get(band.row);
            before && before !== band.key && (renamed[before] = band.key);
            this.bandKeys.set(band.row, band.key);
        });

        this.form.querySelectorAll('[data-tier]').forEach((tier) => {
            const box = tier.querySelector('[data-tier-children]');

            if (!this.tierPrices.has(tier)) {
                this.tierPrices.set(tier, JSON.parse(box.dataset.prices || '{}'));
                box.open = Object.keys(this.tierPrices.get(tier)).length > 0;
            }

            const prices = this.tierPrices.get(tier);
            Object.entries(renamed).forEach(([from, to]) => {
                if (from in prices) {
                    prices[to] = prices[from];
                    delete prices[from];
                }
            });

            const keys = bands.map((band) => band.key).join();

            if (box.dataset.keys !== keys) {
                box.dataset.keys = keys;
                box.hidden = bands.length === 0;
                box.querySelector('[data-tier-child-fields]').innerHTML = bands.map((band) => `<label class="w-28 text-xs">Age ${escapeHtml(band.label)}<input type="number" min="0" step="0.01" name="${escapeHtml(`${box.dataset.name}[${band.key}]`)}" data-tier-child="${escapeHtml(band.key)}" value="${escapeHtml(prices[band.key] ?? '')}" placeholder="By age" class="form-control mt-1"></label>`).join('');
            }
        });
    }

    /** Private bookings card: party ruler, and what happens to sizes without a price. */
    renderSizes() {
        const card = this.form.querySelector('[data-private-sizes]');

        if (!card) {
            return;
        }

        const on = this.value('private_pricing') === 'sizes';
        const fieldset = card.querySelector('[data-sizes]');

        const smallest = number(this.value('min_persons')) ?? 1;
        const sizes = [...card.querySelectorAll('[data-tier]')].map((row, index) => {
            const min = number(row.querySelector('[data-tier-min]').value);
            row.querySelector('[data-tier-dot]').style.background = COLOURS[index % COLOURS.length];

            return { min, max: number(row.querySelector('[data-tier-max]').value) ?? Infinity, colour: COLOURS[index % COLOURS.length] };
        }).filter((size) => size.min !== null);
        const last = Math.min(20, number(this.value('max_persons')) ?? Math.max(10, ...sizes.map((size) => (size.max === Infinity ? size.min : size.max))));
        const people = Array.from({ length: Math.max(0, last - smallest + 1) }, (_, index) => smallest + index);
        const matches = (count) => sizes.filter((size) => count >= size.min && count <= size.max);
        const list = (counts) => `${counts.map(String).reduce((text, count, index) => (index === 0 ? count : `${text}${index === counts.length - 1 ? ' and ' : ', '}${count}`), '')} ${counts.length === 1 && counts[0] === 1 ? 'person' : 'people'}`;
        const twice = people.filter((count) => matches(count).length > 1);
        const none = people.filter((count) => matches(count).length === 0);

        card.querySelector('[data-size-ruler]').innerHTML = ruler(1, Math.max(last, 1), (count) => matches(count)[0]?.colour);
        const note = card.querySelector('[data-size-note]');
        const standard = this.value('group_enabled');
        const [text, warn] = twice.length ? [`Parties of ${list(twice)} are in two sizes. Change the sizes so that they do not overlap.`, true]
            : none.length ? (standard ? [`Parties of ${list(none)} pay the group price.`, false] : [`Parties of ${list(none)} cannot book: add a size for them.`, true])
                : ['', false];
        note.hidden = !on || text === '';
        note.textContent = text;
        note.classList.toggle('bg-warning/10', warn);
        note.classList.toggle('bg-ink-100', !warn);
        fieldset.hidden = !on;
    }

    renderTools() {
        this.root.querySelector('[data-copy-source]').innerHTML = [[null, 'All year'], ...this.seasons.map((season, index) => [index, season.en || 'New season'])]
            .filter(([index]) => index !== this.current)
            .map(([index, name]) => `<option value="${index ?? ''}">${escapeHtml(name)}</option>`).join('');
        this.root.querySelector('[data-tool="copy"]').disabled = this.seasons.length === 0;
        this.renderAdjust();
    }

    /** Prices that "Raise or lower" would change: a chosen nationality starts from the price it pays now. */
    adjusted() {
        const field = (name) => this.root.querySelector(`[data-adjust="${name}"]`).value;
        const by = number(field('by')) ?? 0;
        const step = Number(field('round'));
        const sign = field('how')[0] === '-' ? -1 : 1;
        const rows = field('who') === '' ? [...this.root.querySelectorAll('tr[data-who]')].map((row) => row.dataset.who) : [field('who')];

        return rows.flatMap((who) => this.cols.map((column) => {
            const price = field('who') === '' ? this.own(who, column) : this.effective(who, column);
            const changed = price === null ? null : Math.max(0, field('how').endsWith('%') ? price * (1 + (sign * by) / 100) : price + sign * by);

            return { who, column, price, changed: changed === null ? null : Math.round(Math.round(changed / step) * step * 100) / 100 };
        })).filter(({ price, changed }) => price !== null && changed !== price);
    }

    renderAdjust() {
        const count = this.adjusted().length;
        const button = this.root.querySelector('[data-adjust-apply]');
        button.textContent = count === 0 ? 'Nothing to change' : `Change ${count} ${count === 1 ? 'price' : 'prices'}`;
        button.disabled = count === 0;
    }

    onInput(event) {
        const { target } = event;

        if (target.matches('[data-cell]')) {
            this.set(target.closest('[data-who]').dataset.who, this.cols[target.dataset.cell], target.value === '' ? null : Math.max(0, number(target.value) ?? 0));
            target.classList.remove('is-invalid');
            this.season && delete this.season.error;
            this.renderInherited();
            this.renderAdjust();
            this.renderProblem();

            if (event.type === 'change') {
                this.renderTabs();
            }
        } else if (target.matches('[data-season-input]') && this.season) {
            this.season[target.dataset.seasonInput] = target.type === 'checkbox' ? target.checked : target.value;
            delete this.season.error;
            this.renderProblem();
            this.renderTabs();
            this.renderTimeline();
        } else if (target.matches('[data-adjust]')) {
            this.renderAdjust();

            return;
        } else if (target.matches('[data-tier-child]')) {
            this.tierPrices.get(target.closest('[data-tier]'))[target.dataset.tierChild] = target.value;
            this.renderInherited();
        } else if (target.name === 'private_pricing') {
            const sizes = this.form.querySelector('[data-sizes]');
            sizes.disabled = target.value !== 'sizes';
            sizes.querySelector('[data-tier]') || sizes.disabled || sizes.querySelector('[data-repeater-add]').click();
            this.refresh();
        } else if (target.closest('[data-band], [data-tier], [data-unit], [data-child-policy], [data-private-sizes]') || ['pricing_mode', 'private_enabled', 'group_enabled', 'min_persons', 'max_persons', 'max_adults', 'price_currency'].includes(target.name)) {
            // The switch of the children card enables its fields in its own change listener first.
            queueMicrotask(() => this.refresh());

            return;
        } else {
            return;
        }

        this.serialise();
    }

    onClick(event) {
        const button = event.target.closest('button, a[data-scroll-to]');

        if (!button) {
            return;
        }

        if (button.matches('[data-scroll-to]')) {
            event.preventDefault();
            document.querySelector(button.dataset.scrollTo).scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else if (button.matches('[data-season]')) {
            this.select(button.dataset.season === '' ? null : Number(button.dataset.season));
            this.root.querySelector(`[data-season="${button.dataset.season}"]`).focus();
        } else if (button.matches('[data-season-add]')) {
            this.add({ en: '', it: '', from: '', to: '', yearly: true, active: true, rows: {} });
        } else if (button.matches('[data-season-copy]')) {
            const { en, it, from, to, active, rows } = this.season;
            const prices = Object.fromEntries(Object.entries(rows).map(([who, row]) => [who, { id: null, prices: { ...row.prices } }]));
            this.add({ en: `${en} (copy)`, it, from: from && shiftYears(from, 1), to: to && shiftYears(to, 1), yearly: false, active, rows: prices });
        } else if (button.matches('[data-season-delete]')) {
            const name = this.season.en || 'New season';

            if (window.confirm(`Delete “${name}” and its prices? This happens when you save.`)) {
                this.seasons.splice(this.current, 1);
                this.changed(null);
            }
        } else if (button.matches('[data-tool]')) {
            this.root.querySelectorAll('[data-tool]').forEach((tool) => {
                const open = tool === button && tool.getAttribute('aria-expanded') === 'false';
                tool.setAttribute('aria-expanded', String(open));
                this.root.querySelector(`[data-tool-panel="${tool.dataset.tool}"]`).hidden = !open;
            });
        } else if (button.matches('[data-adjust-apply]')) {
            const changes = this.adjusted();
            changes.forEach(({ who, column, changed }) => this.set(who, column, changed));
            this.changed(this.current);
            toast(`${changes.length} ${changes.length === 1 ? 'price' : 'prices'} changed. Save to keep them.`);
        } else if (button.matches('[data-copy-apply]')) {
            const { value } = this.root.querySelector('[data-copy-source]');
            const source = value === '' ? null : this.seasons[Number(value)];
            this.root.querySelectorAll('tr[data-who]').forEach(({ dataset: { who } }) => this.cols.forEach((column) => {
                const price = this.own(who, column, source);

                // The all-year price for everyone is the last fallback: never emptied by a copy.
                if (price !== null || this.season !== null || who !== 'all') {
                    this.set(who, column, price);
                }
            }));
            this.changed(this.current);
            toast('Prices copied. Save to keep them.');
        }
    }

    add(season) {
        season.colour = COLOURS[this.seasons.length % COLOURS.length];
        this.seasons.push(season);
        this.changed(this.seasons.length - 1);
        this.root.querySelector('[data-season-input="en"]').focus();
        this.root.querySelector('[data-season-tabs]').lastElementChild.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }

    select(index) {
        this.current = index;
        this.refresh();
    }

    /** After a change made by a button: the unsaved guard only sees what the user types. */
    changed(index) {
        this.select(index);
        document.dispatchEvent(new CustomEvent('form:edited'));
    }

    setupCheck() {
        const panel = this.form.querySelector('[data-price-check]');

        if (!panel) {
            return;
        }

        const units = () => {
            const perUnit = this.value('pricing_mode') === 'per_unit';
            const select = panel.querySelector('[data-check="unit"]');
            panel.querySelectorAll('[data-check-units]').forEach((field) => (field.hidden = !perUnit));

            if (select && perUnit) {
                const chosen = select.value;
                select.innerHTML = this.cols.map(({ field, label }) => `<option value="${field.split('.')[1]}">${escapeHtml(label)}</option>`).join('');
                select.value = this.cols.some(({ field }) => field.endsWith(`.${chosen}`)) ? chosen : select.options[0]?.value;
            }
        };
        panel.addEventListener('focusin', units);
        this.form.addEventListener('change', units);
        queueMicrotask(units);

        panel.querySelector('[data-check-run]').addEventListener('click', async (event) => {
            const result = panel.querySelector('[data-check-result]');
            const body = new FormData(this.form);
            // Photos are not part of the price.
            [...body.entries()].forEach(([name, value]) => value instanceof File && body.delete(name));
            body.delete('_method');
            panel.querySelectorAll('[data-check]').forEach((input) => input.closest('[hidden]') || body.set(`check[${input.dataset.check}]`, input.value));
            event.target.disabled = true;

            try {
                const quote = await request(panel.dataset.priceCheck, { method: 'POST', body });
                result.innerHTML = `${quote.lines.map((line) => `<p class="flex justify-between gap-4 py-1 text-sm"><span>${line.quantity} × ${escapeHtml(line.label)} <span class="text-white/60">at ${escapeHtml(line.unit)}</span></span><span>${escapeHtml(line.total)}</span></p>`).join('')}
                    ${quote.lines.length ? `<p class="mt-2 flex items-end justify-between gap-4 border-t border-white/20 pt-3"><span class="text-sm text-gold-500">${escapeHtml(quote.source ?? '')}</span><span class="font-display text-3xl">${escapeHtml(quote.total)}</span></p><p class="text-right text-xs text-white/60">Deposit ${escapeHtml(quote.deposit)}</p>` : ''}
                    ${quote.problems.length ? `<div class="mt-3 rounded-control bg-white/10 px-4 py-3 text-sm"><b>Customers cannot book this:</b> ${quote.problems.map(escapeHtml).join(' ')}</div>` : ''}`;
            } catch (error) {
                const messages = [...new Set(Object.values(error.data?.errors ?? {}).flat())];
                result.innerHTML = `<div class="rounded-control bg-white/10 px-4 py-3 text-sm"><b>Fix this first:</b> ${escapeHtml((messages.length ? messages : [error.message]).slice(0, 3).join(' '))}</div>`;
            } finally {
                event.target.disabled = false;
            }
        });
    }
}

export function initPricing() {
    document.querySelectorAll('[data-pricing]').forEach((root) => new PricingWorkspace(root));

    // An accommodation has children prices without a price grid.
    if (!document.querySelector('[data-pricing]') && document.querySelector('[data-child-policy]')) {
        const form = document.querySelector('[data-child-policy]').closest('form');
        const render = () => renderPolicy('€');
        ['input', 'change', 'repeater:change'].forEach((type) => form.addEventListener(type, render));
        render();
    }
}
