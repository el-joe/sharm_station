/**
 * The page header's "Save changes" submits the form of the open tab: the main form, or the tab's own (children
 * policy, price matrix). Saving one form while another has unsaved edits asks first, since the page reloads.
 */
function saveOpenTab(container, panel) {
    const button = document.querySelector('button[type="submit"].btn-cta[form]');

    if (!button || !panel) {
        return;
    }

    button.dataset.mainForm ??= button.getAttribute('form');
    const main = document.getElementById(button.dataset.mainForm);
    const own = main?.contains(panel) ? null : panel.querySelector(':scope form[id]');
    button.setAttribute('form', own?.id ?? button.dataset.mainForm);

    if (container.dataset.guarded) {
        return;
    }

    container.dataset.guarded = 'true';
    const edited = new Set();
    ['input', 'change'].forEach((type) => container.addEventListener(type, (event) => event.isTrusted && event.target.form && edited.add(event.target.form)));
    document.addEventListener('submit', (event) => {
        const others = [...edited].filter((form) => form !== event.target && form.isConnected && form.method === 'post');

        if (container.contains(event.target) && others.length && !window.confirm('Another tab has unsaved changes. Save this tab only and lose them?')) {
            event.preventDefault();
            event.stopImmediatePropagation();
        }
    }, true);
}

/**
 * Accessible tabs: <div data-tabs> with [role=tab][aria-controls] buttons and [role=tabpanel] panels.
 * The active tab is kept in the URL hash (main editor tabs only) so validation redirects reopen it.
 */
export function initTabs() {
    document.querySelectorAll('[data-tabs]').forEach((container) => {
        const tabs = [...container.querySelectorAll(':scope [role="tab"]')].filter((tab) => tab.closest('[data-tabs]') === container);
        const useHash = container.hasAttribute('data-tabs-hash');

        const activate = (tab, updateHash = false) => {
            tabs.forEach((other) => {
                const selected = other === tab;
                other.setAttribute('aria-selected', String(selected));
                other.tabIndex = selected ? 0 : -1;
                document.getElementById(other.getAttribute('aria-controls'))?.toggleAttribute('hidden', !selected);
            });

            if (useHash) {
                saveOpenTab(container, document.getElementById(tab.getAttribute('aria-controls')));
                document.querySelectorAll('input[name="_tab"]').forEach((input) => {
                    input.value = tab.getAttribute('aria-controls');
                });

                if (updateHash) {
                    history.replaceState(null, '', `#${tab.getAttribute('aria-controls')}`);
                }
            }
        };

        tabs.forEach((tab, index) => {
            tab.addEventListener('click', () => activate(tab, true));
            tab.addEventListener('keydown', (event) => {
                const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];

                if (step) {
                    const next = tabs[(index + step + tabs.length) % tabs.length];
                    next.focus();
                    activate(next, true);
                }
            });
        });

        const fromHash = useHash && location.hash ? tabs.find((tab) => `#${tab.getAttribute('aria-controls')}` === location.hash) : null;
        const withError = tabs.find((tab) => document.getElementById(tab.getAttribute('aria-controls'))?.querySelector('.form-error:not([hidden]), .is-invalid'));
        activate(withError ?? fromHash ?? tabs.find((tab) => tab.getAttribute('aria-selected') === 'true') ?? tabs[0]);

        if (fromHash) {
            requestAnimationFrame(() => window.scrollTo({ top: 0 }));
        }
    });
}
