// A desk is a fixed seat in the room. Changing its catalogue never grants tool permissions.
function configureOffice() {
    const get = (id) => document.getElementById(id);
    const portal = window.frameElement?.office;
    const legacy = !portal && new URLSearchParams(location.search).get('demo') === 'office';
    const local = !legacy && !portal;
    if (!legacy) {
        document.body.classList.add('studio');
        get('office-name').textContent = document.title = 'استودیو نوا';
        document.querySelector('.office-brand small').textContent = 'محلی';
        document.querySelector('.office-brand [data-icon]').dataset.icon = 'Spark';
        for (const [mode, title] of [['spatial', 'فضای سه‌بعدی'], ['bento', 'فهرست']]) {
            const button = document.querySelector('[data-mode=' + mode + ']');
            button.setAttribute('aria-label', title);
            button.querySelector('span').textContent = title;
        }
        for (const button of document.querySelectorAll('.office-header > button')) {
            button.title ||= button.getAttribute('aria-label');
        }
        get('request-input').placeholder = 'امروز چی بسازیم؟';
        get('request-input').maxLength = get('ws-chat-input').maxLength = 4000;
    }
    const library = local ? studioLibrary(SYSTEM_CONFIGS) : SYSTEM_CONFIGS.map((agent, slot) => ({
        ...agent, slot, title: ['پرگار', 'دیده‌بان', 'منابع انسانی', 'پرتال', 'اتوماسیون'][slot],
        quickPrompts: agent.quickPrompts.map((q, i) => ({...q, keywords: keywords[agent.id][i]})),
    }));
    const key = local ? 'nova-layouts-v1' : 'office-layouts-v1';
    let layouts = [];
    let active = null;
    if (!portal) {
        try {
            const saved = JSON.parse(localStorage.getItem(key));
            layouts = (saved?.layouts || []).filter((w) =>
                typeof w?.name === 'string' && Number.isInteger(w.id) && Array.isArray(w.tools));
            active = layouts.find((w) => w.id === saved.active);
        } catch { /* The default office is always usable without storage. */ }
        if (legacy) buildEditor();
    }

    let desks = library;
    if (portal) {
        document.body.classList.add('published-office');
        const exit = document.querySelector('.office-header a');
        exit.querySelector('span').textContent = 'بازگشت به ویترین';
        exit.title = 'بازگشت به ویترین';
        exit.setAttribute('aria-label', exit.title);
        exit.onclick = (event) => { event.preventDefault(); portal.back(); };
        document.querySelector('.office-brand small').textContent = 'پرتال';
        desks = portal.layout.agents.map((profile, index) => {
            const seat = library[[2, 3, 4, 0, 1][index]];
            return {
                ...seat, slug: profile.slug, name: profile.name, title: profile.name,
                subtitle: profile.description, initials: profile.name.slice(0, 2),
                tools: profile.tools, initialRuns: 0,
                quickPrompts: profile.tools.map((tool) => ({
                    tool: tool.name, label: tool.label.replace(/^در حال +/, ''), writes: tool.writes, keywords: tool.name,
                    prompt: 'از ابزار «' + tool.name + '» استفاده کن. ',
                })),
            };
        });
    } else if (active) {
        const selected = library.map((agent) => ({
            ...agent, tools: agent.tools.filter((t) => active.tools.includes(t.name)),
            quickPrompts: agent.quickPrompts.filter((q) => active.tools.includes(q.tool)),
        })).filter((agent) => agent.quickPrompts.length);
        if (local) {
            for (const desk of selected) {
                const nickname = active.names?.[desk.id];
                if (validMemberName(nickname)) {
                    desk.subtitle = desk.title + ' · ' + desk.subtitle;
                    desk.name = desk.title = nickname;
                    desk.initials = nickname.slice(0, 2);
                }
            }
        }
        if (selected.length) desks = selected;
        else active = null;
    }
    // Keep smaller teams centred, regardless of the order in the catalogue.
    const seats = { 1: [4], 2: [2, 3], 3: [2, 4, 3], 4: [2, 0, 1, 3] }[desks.length];
    if (seats) desks = desks.map((desk, index) => ({
        ...desk, slot: seats[index], islandPos: library[seats[index]].islandPos,
    }));
    SYSTEM_CONFIGS.splice(0, SYSTEM_CONFIGS.length, ...desks);
    const fullOffice = !active && legacy;
    if (!fullOffice) {
        const title = portal ? portal.layout.name : active?.name || 'استودیو نوا';
        get('office-name').textContent = title;
        get('office-name').title = title;
        document.title = title;
        get('btn-run-sim').hidden = true;
        const dots = get('assistants').querySelector('span');
        dots.replaceChildren(...desks.map((desk) => {
            const dot = document.createElement('i');
            dot.style.background = desk.accentHex;
            return dot;
        }));
        const shortcuts = document.querySelectorAll('.suggestions [data-task]');
        const candidates = [...desks.flatMap((desk) => desk.quickPrompts.slice(0, 1)),
            ...desks.flatMap((desk) => desk.quickPrompts.slice(1))];
        const picks = local && !active ? [4, 2, 3].map(i => desks[i].quickPrompts[0]) : [...new Map(candidates.map((task) => [task.tool, task])).values()];
        shortcuts.forEach((button, i) => {
            const task = picks[i];
            if (!task) { button.remove(); return; }
            button.dataset.task = task.tool;
            button.firstElementChild.dataset.icon = ['FileText', 'CalendarDays', 'Sparkles'][i];
            button.lastChild.remove();
            const label = document.createElement('span');
            label.textContent = button.title = task.label;
            button.append(label);
        });
    }
    return { portal, fullOffice, local, legacy, team: { library, layouts, active, key }, workspaceKey: portal ? 'portal-' + portal.layout.id : local ? 'nova-' + (active?.id || 'main') : active?.id || 'main' };

    function buildEditor() {
        const panel = get('builder');
        const form = get('office-form');
        const picker = get('desk-picker');
        const list = get('office-list');
        const tools = get('tool-picker');
        const name = form.elements.officeName;
        const error = form.querySelector('.problem');
        let selected, seat;
        list.add(new Option('ساخت دفتر جدید', ''));
        layouts.forEach((item) => list.add(new Option(item.name, item.id)));
        get('switch-office').hidden = !layouts.length;
        get('default-office').hidden = !active;
        for (const agent of library) {
            const button = document.createElement('button');
            button.type = 'button';
            button.innerHTML = `<i data-icon="${['FileText','ChartNoAxesColumn','UsersRound','Layers','Workflow'][agent.slot]}"></i>${agent.title}`;
            button.onclick = () => selectSeat(agent);
            picker.append(button);
        }
        function update() {
            let count = 0;
            for (const agent of library) {
                const included = agent.quickPrompts.some((q) => selected.has(q.tool));
                picker.children[agent.slot].classList.toggle('included', included);
                if (included) count++;
            }
            const total = seat.quickPrompts.filter((q) => selected.has(q.tool)).length;
            get('tool-summary').textContent = `${total.toLocaleString('fa-IR')} از ${seat.tools.length.toLocaleString('fa-IR')} ابزار انتخاب شده`;
            get('desk-summary').textContent = `${count.toLocaleString('fa-IR')} دستیار · ${selected.size.toLocaleString('fa-IR')} ابزار در دفتر`;
            error.textContent = '';
        }
        function selectSeat(agent) {
            seat = agent;
            Array.from(picker.children).forEach((button, i) => button.setAttribute('aria-pressed', i === seat.slot));
            tools.replaceChildren();
            for (const task of agent.quickPrompts) {
                const label = document.createElement('label');
                const input = document.createElement('input');
                input.type = 'checkbox';
                input.checked = selected.has(task.tool);
                input.onchange = () => {
                    if (input.checked) selected.add(task.tool);
                    else selected.delete(task.tool);
                    update();
                };
                label.append(input, task.label);
                tools.append(label);
            }
            update();
        }
        function edit(item) {
            list.value = item?.id || '';
            name.value = item?.name || '';
            selected = new Set(item?.tools || []);
            selectSeat(library.find((a) => a.quickPrompts.some((q) => selected.has(q.tool))) || library[0]);
        }
        function save(activeId, nextLayouts) {
            try {
                localStorage.setItem(key, JSON.stringify({ layouts: nextLayouts, active: activeId }));
                location.reload();
            } catch {
                error.textContent = 'ذخیره در این مرورگر ممکن نیست.';
            }
        }
        list.onchange = () => edit(layouts.find((w) => w.id === Number(list.value)));
        get('new-office').onclick = () => { edit(null); name.focus(); };
        get('default-office').onclick = () => save(null, layouts);
        get('btn-build').onclick = () => { edit(active); panel.showModal(); };
        form.onsubmit = (event) => {
            event.preventDefault();
            if (!selected.size || !name.value.trim()) {
                error.textContent = 'نام دفتر و حداقل یک ابزار را انتخاب کنید.';
                return;
            }
            const id = Number(list.value) || Date.now();
            if (layouts.some((w) => w.id !== id && w.name === name.value.trim())) {
                error.textContent = 'این نام قبلاً استفاده شده است.';
                return;
            }
            const next = layouts.filter((item) => item.id !== id);
            next.push({ id, name: name.value.trim(), tools: [...selected] });
            save(id, next);
        };
    }
}
