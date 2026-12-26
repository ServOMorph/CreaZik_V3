(function () {
    'use strict';

    window.CreaZik.registerPlugin({
        id: 'catalogue',
        title: 'Catalogue',
        init(ctx) {
            if (!ctx.admin) return;
            const esc = ctx.esc;
            let data = null;
            let busy = false;
            let filter = '__all';
            let limit = 50;
            const selStyle = 'flex:1 1 100%;width:100%;min-width:0;max-width:100%;min-height:44px;box-sizing:border-box;padding:0 8px;border:1px solid var(--stroke);border-radius:var(--r-s);background:var(--glass-2);color:var(--text);font:inherit';
            const inputStyle = 'box-sizing:border-box;width:100%;min-width:0;min-height:44px;padding:0 10px;border:1px solid var(--stroke);border-radius:var(--r-s);background:var(--glass-2);color:var(--text);font:inherit';
            ctx.body.innerHTML = '<div class="prog-head"><span class="prog-sub cat-sum"></span></div>'
                + '<div class="cat-ctl" style="display:flex;flex-direction:column;gap:6px;margin:6px 0 8px">'
                + '<input type="search" class="cat-search" placeholder="Rechercher un titre ou une playlist" aria-label="Rechercher un morceau" autocomplete="off" style="' + inputStyle + '">'
                + '<select class="cat-filter" aria-label="Filtrer par catégorie" style="' + selStyle + '"></select></div>'
                + '<div class="cat-msg prog-empty" style="color:var(--err)" hidden></div>'
                + '<div class="prog-zone cat-list"></div>';
            const sumEl = ctx.body.querySelector('.cat-sum');
            const ctlEl = ctx.body.querySelector('.cat-ctl');
            const searchEl = ctx.body.querySelector('.cat-search');
            const filterEl = ctx.body.querySelector('.cat-filter');
            const msgEl = ctx.body.querySelector('.cat-msg');
            const listEl = ctx.body.querySelector('.cat-list');

            function setMsg(text) {
                msgEl.textContent = text || '';
                msgEl.hidden = !text;
            }

            function trackSelect(it) {
                const cur = it.manual && it.category ? it.category + '/' + it.subcategory : '';
                let found = !cur;
                let h = '<select class="cat-sel" data-key="' + esc(it.id) + '" aria-label="Classement de ' + esc(it.title) + '" style="' + selStyle + '">'
                    + '<option value="">Automatique</option>';
                (data.categories || []).forEach(cat => {
                    const subs = cat.subcategories || [];
                    h += '<optgroup label="' + esc(cat.label) + '">';
                    subs.forEach(sub => {
                        const v = cat.id + '/' + sub.id;
                        if (v === cur) found = true;
                        h += '<option value="' + esc(v) + '"' + (v === cur ? ' selected' : '') + '>' + esc(sub.label) + '</option>';
                    });
                    h += '</optgroup>';
                });
                if (!found) {
                    h += '<option value="' + esc(cur) + '" selected>' + esc(it.category + ' / ' + it.subcategory) + '</option>';
                }
                return h + '</select>';
            }

            function filtered() {
                const q = String(searchEl.value || '').trim().toLowerCase();
                return (data.tracks || []).filter(t => {
                    if (filter === '') {
                        if (t.category) return false;
                    } else if (filter !== '__all' && t.category !== filter) {
                        return false;
                    }
                    if (!q) return true;
                    return String(t.title || '').toLowerCase().indexOf(q) >= 0
                        || String(t.playlist || '').toLowerCase().indexOf(q) >= 0;
                });
            }

            function renderList() {
                if (!data) return;
                const rows = filtered();
                const shown = rows.slice(0, limit);
                let html = shown.length ? shown.map(it => '<div class="prog-item" style="flex-wrap:wrap;align-items:center;gap:4px;padding:6px 8px">'
                    + '<div class="prog-main" style="flex:1 1 150px;min-width:0">'
                    + '<span class="prog-title">' + esc(it.title) + '</span>'
                    + '<span class="prog-sub">' + esc(it.playlist) + '</span></div>'
                    + (it.manual ? '<span class="prog-badge">corrigé</span>' : '')
                    + trackSelect(it) + '</div>').join('') : '<div class="prog-empty">Aucun morceau.</div>';
                if (rows.length > shown.length) {
                    html += '<button type="button" class="prog-pl-act" data-act="more" style="align-self:flex-start">Voir plus</button>';
                }
                listEl.innerHTML = html;
            }

            function render() {
                if (!data) {
                    sumEl.textContent = '';
                    ctlEl.style.display = 'none';
                    listEl.innerHTML = '<div class="prog-empty">Catalogue indisponible : relancer le serveur radio.</div>';
                    return;
                }
                ctlEl.style.display = 'flex';
                sumEl.textContent = (data.tracks || []).length + ' morceaux, ' + (Number(data.unclassified) || 0) + ' non classés';
                const opts = ['<option value="__all">Toutes les catégories</option>']
                    .concat((data.categories || []).map(c => '<option value="' + esc(c.id) + '">' + esc(c.label) + '</option>'))
                    .concat(['<option value="">Non classés</option>']);
                filterEl.innerHTML = opts.join('');
                filterEl.value = filter;
                renderList();
            }

            async function loadCatalog() {
                const d = await ctx.getJSON('api/admin/catalog', null);
                if (!d || !Array.isArray(d.tracks) || !Array.isArray(d.categories)) {
                    data = null;
                    render();
                    return;
                }
                data = d;
                render();
            }

            async function classify(sel) {
                if (!data || busy) return;
                const v = sel.value;
                let category = '';
                let subcategory = '';
                if (v) {
                    const idx = v.indexOf('/');
                    category = idx < 0 ? v : v.slice(0, idx);
                    subcategory = idx < 0 ? '' : v.slice(idx + 1);
                }
                busy = true;
                sel.disabled = true;
                let ok = false;
                let why = '';
                try {
                    const r = await ctx.postJSON('api/admin/catalog/classement', {key: sel.dataset.key, category, subcategory});
                    ok = !!(r && r.ok);
                    if (!ok) why = (await r.json().catch(() => ({}))).error || '';
                } catch (e) {
                    ok = false;
                }
                busy = false;
                if (ok) {
                    setMsg('');
                    limit = 50;
                    await loadCatalog();
                } else {
                    setMsg(why ? 'Correction non enregistrée : ' + why : 'Correction refusée.');
                    renderList();
                }
            }

            ctx.body.addEventListener('input', ev => {
                if (ev.target !== searchEl) return;
                limit = 50;
                renderList();
            });
            ctx.body.addEventListener('change', ev => {
                if (ev.target === filterEl) {
                    filter = filterEl.value;
                    limit = 50;
                    renderList();
                    return;
                }
                if (ev.target.classList && ev.target.classList.contains('cat-sel')) {
                    classify(ev.target);
                }
            });
            ctx.body.addEventListener('click', ev => {
                const btn = ev.target.closest('[data-act="more"]');
                if (!btn) return;
                limit += 50;
                renderList();
            });
            this.show = () => {
                if (!data && !busy) loadCatalog();
                else render();
            };
        },
        open() {
            if (this.show) this.show();
        }
    });
}());
