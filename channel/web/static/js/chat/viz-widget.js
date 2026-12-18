/**
 * L2 Visualizer — mount show_widget fragments as non-collapsing chat cards.
 * Strategy A: mount only when the full fragment is available (no streaming HTML).
 * Card chrome: ⋯ menu → copy / view source (WorkBuddy-parity for UI对比).
 */
(function (global) {
    'use strict';

    const VIZ_CSP =
        "default-src 'none'; img-src data: blob: https:; " +
        "style-src 'unsafe-inline'; script-src 'unsafe-inline' https://cdnjs.cloudflare.com " +
        "https://esm.sh https://cdn.jsdelivr.net https://unpkg.com; " +
        "font-src data: https:; connect-src 'none'; frame-src 'none'; object-src 'none';";

    /** @type {WeakMap<HTMLElement, string>} */
    const codeByCard = new WeakMap();
    let openMenu = null;
    let codeModal = null;

    function escapeAttr(s) {
        return String(s || '')
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')
            .replace(/</g, '&lt;');
    }

    function isZh() {
        return typeof currentLang === 'undefined' || String(currentLang).startsWith('zh');
    }

    function label(zh, en) {
        return isZh() ? zh : en;
    }

    function copyText(text) {
        if (typeof copyToClipboard === 'function') {
            return copyToClipboard(text);
        }
        if (navigator.clipboard && window.isSecureContext) {
            return navigator.clipboard.writeText(text);
        }
        return new Promise((resolve, reject) => {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px';
            document.body.appendChild(ta);
            ta.select();
            try {
                document.execCommand('copy') ? resolve() : reject(new Error('copy failed'));
            } catch (e) {
                reject(e);
            } finally {
                ta.remove();
            }
        });
    }

    function wrapFragment(code, widgetId) {
        return `<!DOCTYPE html><html><head><meta charset="utf-8"/>` +
            `<meta http-equiv="Content-Security-Policy" content="${VIZ_CSP}"/>` +
            `<style>html,body{margin:0;padding:0;background:transparent;overflow:hidden;}` +
            `.viz-root{padding:4px 0;}</style></head><body>` +
            `<div class="viz-root" id="viz-root">${code}</div>` +
            `<script>(function(){` +
            `function report(){var h=Math.max(document.body.scrollHeight,document.documentElement.scrollHeight);` +
            `parent.postMessage({type:'viz-resize',id:${JSON.stringify(widgetId || '')},height:h},'*');}` +
            `report();` +
            `if(window.ResizeObserver){new ResizeObserver(report).observe(document.body);}` +
            `window.addEventListener('load',report);` +
            `})();<\/script></body></html>`;
    }

    function ensureHost(botEl) {
        if (!botEl) return null;
        const panel = botEl.querySelector('.msg-content') || botEl;
        let host = panel.querySelector('.viz-widgets');
        if (!host) {
            host = document.createElement('div');
            host.className = 'viz-widgets';
            const answer = panel.querySelector('.answer-content');
            if (answer) {
                panel.insertBefore(host, answer);
            } else {
                panel.appendChild(host);
            }
        }
        return host;
    }

    function closeMenu() {
        if (openMenu) {
            openMenu.remove();
            openMenu = null;
        }
    }

    function flashCopied(btn) {
        const span = btn.querySelector('span');
        if (!span) return;
        const prev = span.textContent;
        span.textContent = label('已复制', 'Copied');
        btn.classList.add('is-copied');
        setTimeout(() => {
            span.textContent = prev;
            btn.classList.remove('is-copied');
        }, 1200);
    }

    function openCodeModal(code, moduleName) {
        closeMenu();
        if (!codeModal) {
            codeModal = document.createElement('div');
            codeModal.className = 'viz-code-modal';
            codeModal.innerHTML =
                `<div class="viz-code-modal-backdrop" data-viz-close="1"></div>` +
                `<div class="viz-code-modal-panel" role="dialog" aria-modal="true">` +
                `<div class="viz-code-modal-header">` +
                `<span class="viz-code-modal-title"></span>` +
                `<div class="viz-code-modal-actions">` +
                `<button type="button" class="viz-code-modal-copy"><i class="fas fa-copy"></i><span></span></button>` +
                `<button type="button" class="viz-code-modal-x" data-viz-close="1" aria-label="Close">` +
                `<i class="fas fa-times"></i></button>` +
                `</div></div>` +
                `<pre class="viz-code-modal-pre"><code></code></pre>` +
                `</div>`;
            document.body.appendChild(codeModal);
            codeModal.addEventListener('click', (ev) => {
                if (ev.target.closest('[data-viz-close]')) {
                    codeModal.classList.remove('is-open');
                }
            });
            codeModal.querySelector('.viz-code-modal-copy').addEventListener('click', async (ev) => {
                const btn = ev.currentTarget;
                const text = codeModal._vizCode || '';
                try {
                    await copyText(text);
                    flashCopied(btn);
                } catch (_) { /* ignore */ }
            });
            document.addEventListener('keydown', (ev) => {
                if (ev.key === 'Escape' && codeModal.classList.contains('is-open')) {
                    codeModal.classList.remove('is-open');
                }
            });
        }
        codeModal._vizCode = code;
        codeModal.querySelector('.viz-code-modal-title').textContent =
            label('查看代码', 'View code') + (moduleName ? ` · ${moduleName}` : '');
        codeModal.querySelector('.viz-code-modal-copy span').textContent =
            label('复制代码', 'Copy code');
        codeModal.querySelector('code').textContent = code;
        codeModal.classList.add('is-open');
    }

    function openCardMenu(anchorBtn, card) {
        closeMenu();
        const code = codeByCard.get(card) || '';
        const moduleName = card.dataset.vizModule || 'diagram';
        const menu = document.createElement('div');
        menu.className = 'viz-widget-menu';
        menu.innerHTML =
            `<button type="button" class="viz-widget-menu-item" data-act="copy">` +
            `<i class="fas fa-copy"></i><span>${label('复制代码', 'Copy code')}</span></button>` +
            `<button type="button" class="viz-widget-menu-item" data-act="view">` +
            `<i class="fas fa-code"></i><span>${label('查看代码', 'View code')}</span></button>`;
        document.body.appendChild(menu);
        openMenu = menu;

        const rect = anchorBtn.getBoundingClientRect();
        const mw = menu.offsetWidth;
        let left = rect.right - mw;
        if (left < 8) left = 8;
        let top = rect.bottom + 6;
        if (top + menu.offsetHeight > window.innerHeight - 8) {
            top = Math.max(8, rect.top - menu.offsetHeight - 6);
        }
        menu.style.left = left + 'px';
        menu.style.top = top + 'px';

        menu.addEventListener('click', async (ev) => {
            const item = ev.target.closest('[data-act]');
            if (!item) return;
            const act = item.dataset.act;
            if (act === 'copy') {
                try {
                    await copyText(code);
                    flashCopied(item);
                    setTimeout(closeMenu, 600);
                } catch (_) {
                    closeMenu();
                }
            } else if (act === 'view') {
                openCodeModal(code, moduleName);
            }
        });
    }

    function bindCardChrome(card) {
        if (card.dataset.vizChromeBound === '1') return;
        card.dataset.vizChromeBound = '1';
        const more = card.querySelector('.viz-widget-more');
        if (!more) return;
        more.addEventListener('click', (ev) => {
            ev.stopPropagation();
            if (openMenu) {
                closeMenu();
                return;
            }
            openCardMenu(more, card);
        });
    }

    function mountWidget(botEl, widget) {
        if (!widget || !widget.code) return null;
        const host = ensureHost(botEl);
        if (!host) return null;
        const id = widget.id || ('w-' + Math.random().toString(36).slice(2, 10));
        const moduleName = widget.module || 'diagram';
        let card = host.querySelector(`[data-viz-id="${CSS.escape(id)}"]`);
        if (!card) {
            card = document.createElement('div');
            card.className = 'viz-widget-card';
            card.dataset.vizId = id;
            card.dataset.vizModule = moduleName;
            card.innerHTML =
                `<div class="viz-widget-header">` +
                `<span class="viz-widget-label">${escapeAttr(moduleName)}</span>` +
                `<button type="button" class="viz-widget-more" aria-label="${label('更多', 'More')}">` +
                `<i class="fas fa-ellipsis"></i></button>` +
                `</div>` +
                `<iframe class="viz-widget-frame" title="visualizer" ` +
                `sandbox="allow-scripts" referrerpolicy="no-referrer"></iframe>`;
            host.appendChild(card);
            bindCardChrome(card);
        } else {
            card.dataset.vizModule = moduleName;
            const labelEl = card.querySelector('.viz-widget-label');
            if (labelEl) labelEl.textContent = moduleName;
            bindCardChrome(card);
        }
        codeByCard.set(card, widget.code);
        const frame = card.querySelector('iframe');
        if (frame) {
            frame.srcdoc = wrapFragment(widget.code, id);
        }
        return card;
    }

    function mountWidgets(botEl, widgets) {
        if (!Array.isArray(widgets)) return;
        widgets.forEach((w) => mountWidget(botEl, w));
    }

    function onMessage(ev) {
        const data = ev && ev.data;
        if (!data || data.type !== 'viz-resize') return;
        const id = data.id;
        const height = Number(data.height);
        if (!id || !Number.isFinite(height) || height <= 0) return;
        document.querySelectorAll(`.viz-widget-card[data-viz-id="${CSS.escape(id)}"] iframe`).forEach((frame) => {
            frame.style.height = Math.min(Math.max(height + 8, 48), 2400) + 'px';
        });
    }

    if (typeof window !== 'undefined') {
        window.addEventListener('message', onMessage);
        document.addEventListener('click', (ev) => {
            if (openMenu && !ev.target.closest('.viz-widget-menu') && !ev.target.closest('.viz-widget-more')) {
                closeMenu();
            }
        });
        window.addEventListener('scroll', closeMenu, true);
        window.addEventListener('resize', closeMenu);
        global.mountVizWidget = mountWidget;
        global.mountVizWidgets = mountWidgets;
    }
})(typeof window !== 'undefined' ? window : globalThis);
