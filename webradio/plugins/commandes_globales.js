(function () {
    'use strict';

    function prevKey(played) {
        const list = Array.isArray(played) ? played : [];
        for (let i = list.length - 1; i >= 0; i--) {
            const it = list[i];
            if (it && !it.jingle && typeof it.key === 'string' && it.key) return it.key;
        }
        return null;
    }

    function onAir(live) {
        const list = (live.active || []).filter(it => it && !it.jingle);
        return list.length ? list.reduce((a, b) => (b.start >= a.start ? b : a)).key : null;
    }

    function stepBack(trail, live) {
        const played = (Array.isArray(live.played) ? live.played : []).filter(it => it && !it.jingle && it.key).map(it => it.key);
        const asked = trail ? trail.keys[trail.pos] : undefined;
        const coming = (live.upcoming || []).slice(0, 2).some(it => it.explicit && it.key === asked);
        if (asked && (onAir(live) === asked || coming)) return {keys: trail.keys, pos: trail.pos - 1};
        return {keys: played, pos: played.length - 1};
    }

    window.CreaZik.registerPlugin({
        id: 'commandes-globales',
        title: 'Commandes globales (tous les auditeurs)',
        prevKey,
        stepBack,
        init(ctx) {
            let trail = null;
            const adm = ctx.admin;
            if (!adm) return;
            ctx.body.className = 'global-ctl';
            ctx.body.innerHTML = '<p class="global-label">Radio pour tous les auditeurs</p>'
                + '<div class="global-btns">'
                + '<button type="button" class="btn-global" data-act="prev" aria-label="Précédent pour tous les auditeurs">&#9198; Précédent (tous)</button>'
                + '<button type="button" class="btn-global" data-act="next" aria-label="Suivant pour tous les auditeurs">Suivant (tous) &#9197;</button>'
                + '</div><span class="global-hint" role="status" aria-live="polite"></span>';
            const hint = ctx.body.querySelector('.global-hint');
            const btns = Array.from(ctx.body.querySelectorAll('.btn-global'));
            ctx.body.addEventListener('click', async ev => {
                const btn = ev.target.closest('.btn-global');
                if (!btn || btn.disabled) return;
                hint.textContent = '';
                let body;
                let next = null;
                if (btn.dataset.act === 'prev') {
                    next = stepBack(trail, adm.live());
                    const key = next.keys[next.pos];
                    if (!key) {
                        hint.textContent = 'Aucun morceau précédent.';
                        return;
                    }
                    body = {action: 'now', key};
                } else {
                    body = {action: 'skip'};
                }
                btns.forEach(b => { b.disabled = true; });
                const ok = await adm.radioAction(body);
                if (ok) trail = next;
                hint.textContent = ok ? '' : 'Action refusée par le serveur.';
                setTimeout(() => btns.forEach(b => { b.disabled = false; }), 800);
            });
        }
    });
}());
