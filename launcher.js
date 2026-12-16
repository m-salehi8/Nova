// Shared entry points for the spatial office. The catalogue and icons load before this file.
function createOfficeLauncher({ portal, local, workspaceKey, onResult, run, openAgent, openStore, renderRichCard }) {
    const get = (id) => document.getElementById(id);
    const icon = (name) => `<svg class="line-icon" aria-hidden="true" viewBox="0 0 24 24">${paths[name]}</svg>`;
    document.querySelectorAll('[data-icon]').forEach((el) => {
        el.innerHTML = icon(el.dataset.icon);
    });

    const services = SYSTEM_CONFIGS.flatMap((agent) =>
        agent.quickPrompts.map((q) => ({
            ...q, agent, info: agent.tools.find((t) => t.name === q.tool),
        })),
    );
    const byTool = new Map(services.map((task) => [task.tool, task]));
    let choosingAgent = false;
    let pendingText = '';
    const palette = get('palette-dialog');
    const search = get('palette-input');
    const results = get('palette-results');
    const request = get('request-input');
    const history = get('history-dialog');
    const menu = get('office-menu');

    menu.addEventListener('click', (event) => {
        if (event.target.closest('button')) menu.hidePopover();
    });

    function resolve(text, scope) {
        if (portal) return null;
        const matches = matchOfficeTasks(services, local ? text.split(/[:：]/)[0] : text, scope);
        if (!normalize(text) || !matches.length) return null;
        // A partial name or multiple plausible services need an explicit choice.
        if (matches[0].score < 5 || (matches[0].score < 100 && matches[1]?.score >= 5)) return null;
        return { ...matches[0].t, prompt: text };
    }

    function previewRoute() {
        const task = resolve(request.value);
        const route = get('route');
        route.textContent = !request.value.trim() ? '' : task
            ? `${task.agent.title} · ${task.label}${task.writes ? ' · نیاز به تأیید' : ''}`
            : portal ? 'برای انتخاب دستیار، ارسال را بزنید.' : 'برای انتخاب خدمت، دکمهٔ ارسال را بزنید.';
        document.querySelectorAll('.node-overlay').forEach((label) => {
            label.classList.toggle('destination', label.dataset.agent === task?.agent.id);
        });
    }
    request.oninput = previewRoute;

    get('request').addEventListener('submit', (event) => {
        event.preventDefault();
        const text = request.value.trim();
        const task = resolve(text);
        if (portal && text) return openPalette('', true);
        if (!task) return local ? openPalette('', false, text) : openPalette(text);
        if (run(task)) {
            request.value = '';
            previewRoute();
        }
    });
    document.querySelectorAll('[data-task]').forEach((button) => {
        button.onclick = () => {
            const candidates = services.filter((t) => t.tool === button.dataset.task);
            if (candidates.length > 1) openPalette(button.dataset.task);
            else run(candidates[0]);
        };
    });

    const shortcuts = [
        ...SYSTEM_CONFIGS.map((agent) => ({
            name: agent.title, detail: 'گفت‌وگو با دستیار', color: agent.accentHex,
            action: () => choosingAgent ? portal.compose(agent.slug, request.value.trim()) : openAgent(agent.id),
        })),
        ...(portal || local) ? [] : [{ name: 'فروشگاه پاداش‌ها', detail: 'تبدیل سکه به هدیه', color: '#e09811', action: openStore }],
    ];

    function renderPalette() {
        const query = normalize(search.value);
        const entries = choosingAgent ? [] : matchOfficeTasks(services, search.value).map(({ t }) => ({
            name: t.label, color: t.agent.accentHex, tool: t.tool,
            detail: t.agent.title + (t.writes ? ' · نیاز به تأیید' : ''),
            action: () => {
                if (!pendingText) return run(t);
                if (run({ ...t, prompt: pendingText })) {
                    request.value = '';
                    previewRoute();
                }
            },
        }));
        if (!pendingText) entries.push(...shortcuts.filter((entry) => normalize(entry.name + entry.detail).includes(query)));
        get('result-count').textContent = choosingAgent ? 'این درخواست را با کدام دستیار ادامه می‌دهید؟' : query
            ? entries.length ? 'گزینهٔ موردنظر را انتخاب کنید' : 'نتیجه‌ای پیدا نشد. نام ابزار یا دستیار را امتحان کن.'
            : `${services.length.toLocaleString('fa-IR')} خدمت · دستیارها${portal || local ? '' : ' و فروشگاه'}`;
        if (pendingText && !query) get('result-count').textContent = 'کدام ابزار را روی متن خودت اجرا کنم؟';
        results.replaceChildren();
        for (const entry of entries) {
            const button = document.createElement('button');
            if (entry.tool) button.dataset.service = entry.tool;
            button.innerHTML = `<i style="background:${entry.color}"></i><strong></strong>
                <small></small>${icon('ChevronLeft')}`;
            button.querySelector('strong').textContent = entry.name;
            button.querySelector('small').textContent = entry.detail;
            if (local) {
                const service = byTool.get(entry.tool);
                const glyph = {design:'WandSparkles',research:'Search',writing:'FileText',planning:'CalendarDays',analysis:'ChartNoAxesColumn'};
                button.querySelector('i').innerHTML = icon(service ? glyph[service.agent.id] : 'UsersRound');
                if (service) button.querySelector('small').textContent = service.agent.title+' · '+service.info.desc;
            }
            button.onclick = () => {
                palette.close();
                entry.action();
            };
            results.append(button);
        }
        if (!entries.length) {
            const clear = document.createElement('button');
            clear.textContent = 'نمایش همه خدمات';
            clear.onclick = () => openPalette('', choosingAgent, pendingText);
            results.append(clear);
        }
        results.scrollTop = 0;
    }

    function openPalette(value = '', choose = false, draft = '') {
        pendingText = draft;
        choosingAgent = choose;
        search.value = value;
        renderPalette();
        if (!palette.open) palette.showModal();
        search.select();
    }

    get('services').onclick = get('btn-open-palette').onclick = () => openPalette();
    get('btn-close-palette').onclick = () => palette.close();
    search.oninput = renderPalette;
    palette.addEventListener('keydown', (event) => {
        if (event.isComposing) return;
        // A search input otherwise consumes the first Escape to clear its value.
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            palette.close();
            return;
        }
        if (event.key === 'Enter' && event.target === search) {
            event.preventDefault();
            if (results.childElementCount === 1) results.firstElementChild.click();
            else results.firstElementChild.focus();
        }
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
        event.preventDefault();
        const down = event.key === 'ArrowDown';
        if (event.target === search) (down ? results.firstElementChild : results.lastElementChild).focus();
        else ((down ? event.target.nextElementSibling : event.target.previousElementSibling) || search).focus();
    });

    // Only store catalogue IDs and outcomes for this tab. Never persist employee input.
    const key = workspaceKey === 'main' ? 'office-activity-v1' : 'office-activity-' + workspaceKey;
    let activity = [];
    try {
        activity = JSON.parse(sessionStorage.getItem(key) || '[]').filter(
            (item) => byTool.has(item?.tool) && Number.isFinite(item.time),
        ).slice(0, 30);
    } catch { /* Storage may be unavailable when running from a local file. */ }

    function record(tool, cancelled = false) {
        onResult(tool, cancelled);
        activity.unshift({ tool, cancelled, time: Date.now() });
        activity.length = Math.min(30, activity.length);
        try { sessionStorage.setItem(key, JSON.stringify(activity)); } catch { /* Keep in memory. */ }
        if (history.open) renderActivity();
    }

    function renderActivity() {
        get('activities').innerHTML = activity.map(({ tool, cancelled, time }) => {
            const task = byTool.get(tool);
            const clock = new Date(time).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
            return `<details>
                <summary><strong>${task.label}</strong><small>${task.agent.title} · ${clock}</small>
                    <span class="${cancelled ? 'cancelled' : ''}">${cancelled ? 'لغو شد' : 'انجام شد'}</span>${icon('ChevronDown')}
                </summary>
                <div>${cancelled ? 'این درخواست را لغو کردید.' : task.reply + renderRichCard(task.richCard)}</div>
            </details>`;
        }).join('') || '<p>هنوز درخواستی ندارید. نتیجهٔ درخواست‌های این برگه را اینجا می‌بینید.</p>';
    }

    get('btn-history').onclick = () => {
        renderActivity();
        history.showModal();
    };
    history.querySelector('button').onclick = () => history.close();
    return { openPalette, resolve, record };
}
