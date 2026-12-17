/**
 * Asks before leaving a page with unsaved edits: the booking editor and the forms of the big tabbed editors.
 */
const GUARDED = 'form[data-booking-editor], [data-tabs-hash] form[method="POST" i]';
let dirty = false;

export function clearUnsaved() {
    dirty = false;
}

export function initUnsavedGuard() {
    ['input', 'change'].forEach((type) => document.addEventListener(type, (event) => {
        // Scripts fill fields while the page starts; the date picker reports the user's choice with a scripted event.
        if ((event.isTrusted || event.target._flatpickr) && event.target.closest?.(GUARDED)) {
            dirty = true;
        }
    }));
    document.addEventListener('form:edited', () => {
        dirty = true;
    });
    document.addEventListener('submit', (event) => {
        if (!event.defaultPrevented) {
            clearUnsaved();
        }
    });
    window.addEventListener('beforeunload', (event) => {
        if (dirty) {
            event.preventDefault();
        }
    });
}
