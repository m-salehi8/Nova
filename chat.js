function installChat({ agents, workspaceKey, resolve, delegate, current }) {
    const icon = name => `<svg class="line-icon" aria-hidden="true" viewBox="0 0 24 24">${paths[name]}</svg>`;
    const byId = id => document.getElementById(id);
    const launch = document.createElement('button');
    launch.id = 'open-chat';
    launch.setAttribute('aria-label','گفت‌وگو');
    launch.setAttribute('aria-haspopup', 'dialog');
    launch.innerHTML = icon('Sparkles') + '<span>گفت‌وگو</span>';
    document.querySelector('.views').prepend(launch);
    byId('nova-help').querySelector('[data-next=tools]').insertAdjacentHTML('beforebegin',
        '<button data-next="open-chat">گفت‌وگو با نوا</button>');
    const desk = document.createElement('button');
    desk.id = 'desk-chat';
    desk.innerHTML = icon('Sparkles') + ' گفت‌وگوی تخصصی';
    byId('desk-jobs').before(desk);

    const dialog = document.createElement('dialog');
    dialog.id = 'nova-chat';
    dialog.setAttribute('aria-label','گفت‌وگو با نوا');
    document.body.append(dialog);
    dialog.innerHTML = `
        <aside>
            <header><b>${icon('Sparkles')} گفت‌وگوهای من</b><button id="hide-list" aria-label="بستن فهرست">${icon('X')}</button></header>
            <button id="fresh" class="primary">${icon('Plus')} گفت‌وگوی تازه</button>
            <label>${icon('Search')}<input id="find-chat" type="search" placeholder="جست‌وجو در پیام‌ها" aria-label="جست‌وجو در پیام‌ها"></label>
            <nav aria-label="گفت‌وگوهای ذخیره‌شده"></nav>
            <small id="storage-info"></small>
        </aside>
        <section>
            <header>
                <button id="show-list" aria-label="گفت‌وگوهای من">${icon('PanelRight')}</button>
                <strong id="chat-title"></strong>
                <button id="pin-chat" title="سنجاق گفتگو" aria-label="سنجاق گفتگو">${icon('Target')}</button>
                <button id="export-chat" title="دانلود گفتگو" aria-label="دانلود گفتگو">${icon('ArrowUpLeft')}</button>
                <button id="delete-chat" title="حذف گفتگو" aria-label="حذف گفتگو">${icon('X')} حذف</button>
                <button id="close-chat" aria-label="بازگشت به استودیو">${icon('X')}</button>
            </header>
            <div id="chat-scroll">
                <div id="welcome">
                    <img src="assets/assistant.webp" alt="">
                    <h2>از کجا شروع کنیم؟</h2>
                    <p id="chat-hint"></p>
                    <div id="examples"></div>
                </div>
                <div id="turns" role="log" aria-label="پیام‌ها"></div>
            </div>
            <footer>
                <div id="chat-info" role="status"></div>
                <form id="chat-form">
                    <details id="refs"><summary>${icon('FileText')} <span>یادداشت و فایل متنی</span></summary>
                        <textarea maxlength="6000" rows="3" id="notes" aria-label="یادداشت گفتگو" placeholder="یادداشت‌های این گفتگو"></textarea>
                        <label>افزودن فایل متنی <input type="file" accept=".txt,.md,.csv" id="attach"></label>
                    </details>
                    <textarea id="question" aria-label="پیام به نوا" dir="auto" maxlength="4000" rows="2" placeholder="پیامت رو بنویس…"></textarea>
                    <div class="controls">
                        <select id="who" aria-label="همکار"><option value="">نوا</option></select>
                        <select id="engine" aria-label="ابزار"><option value="auto">خودکار</option></select>
                        <button class="primary" aria-label="ارسال پیام" id="send-chat">${icon('Up')}</button>
                    </div>
                </form>
                <small id="route-info"></small>
            </footer>
        </section>`;
    const el = id => dialog.querySelector('#'+id);
    const tools = agents.flatMap(agent => agent.quickPrompts.map(task => ({...task, agent})));
    const who = el('who'), engine = el('engine'), input = el('question'), notes = el('notes');
    const nav = dialog.querySelector('nav'), scroll = el('chat-scroll'), log = el('turns');
    for (const agent of agents) who.add(new Option(agent.title, agent.id));
    const key = 'nova-chats-v1-' + workspaceKey;
    const fresh = () => ({ turns:[], notes:'', pinned:false });
    const title = item => item.turns[0]?.q.slice(0,48) || 'گفت‌وگوی تازه';
    let chats = [], snapshot = null, thread = fresh();
    function storageWarning() {
        el('storage-info').textContent = 'ذخیره نشد. گفتگو را دانلود کن و پیش از ادامه صفحه را تازه کن.';
    }
    el('storage-info').textContent = 'گفتگوها و متن فایل‌ها در همین مرورگر ذخیره می‌شوند.';
    try {
        snapshot = localStorage.getItem(key);
        const saved = JSON.parse(snapshot);
        if (Array.isArray(saved)) chats = saved.filter(t => Array.isArray(t?.turns) && t.turns.length &&
            t.turns.every(r => typeof r?.q === 'string' && typeof r.a === 'string' && typeof r.by === 'string'));
    } catch { storageWarning(); }
    function save() {
        try {
            if (localStorage.getItem(key) !== snapshot) return storageWarning();
            const value = JSON.stringify(chats);
            localStorage.setItem(key,value);
            snapshot = value;
        } catch { storageWarning(); }
    }
    function button(text, action, glyph) {
        const b = document.createElement('button');
        if (glyph) b.innerHTML = icon(glyph);
        b.append(document.createTextNode(text));
        b.onclick = action;
        return b;
    }
    function historyList() {
        nav.replaceChildren();
        const term = normalize(el('find-chat').value);
        const matches = chats.filter(t => !term || t.turns.some(r => normalize(r.q+' '+r.a).includes(term)));
        for (const item of matches.sort((a,b) => Number(b.pinned)-Number(a.pinned))) {
            const b = button('', () => select(item), item.pinned ? 'Target' : 'FileText');
            const label = document.createElement('span');
            label.textContent = title(item);
            b.append(label);
            b.setAttribute('aria-current',item === thread);
            nav.append(b);
        }
        if (!matches.length) nav.textContent = term ? 'چیزی پیدا نشد.' : 'اولین گفتگو اینجا می‌آید.';
    }
    function select(item) {
        thread = item;
        notes.value = item.notes || '';
        input.value = '';
        el('refs').open = false;
        el('chat-info').textContent = '';
        dialog.classList.remove('listing');
        who.value = agents.some(a => a.id === item.who) ? item.who : '';
        modes(item.engine);
        render();
    }
    function modes(preferred) {
        engine.replaceChildren(new Option('خودکار','auto'));
        for (const t of tools.filter(t => !who.value || who.value === t.agent.id))
            engine.add(new Option(t.label, t.tool));
        if ([...engine.options].some(o => o.value === preferred)) engine.value = preferred;
        const examples = el('examples');
        examples.replaceChildren();
        const picks = tools.filter(t => who.value ? t.agent.id === who.value :
            ['analysis.change','writing.outline','planning.list','design.palette'].includes(t.tool));
        for (const t of (picks.length ? picks : tools).slice(0,4)) {
            examples.append(button(t.label, () => {
                input.value = t.prompt;
                engine.value = 'auto';
                preview();
                input.focus();
            }, {analysis:'ChartNoAxesColumn',writing:'FileText',planning:'CalendarDays',design:'WandSparkles',research:'Search'}[t.agent.id]));
        }
        el('chat-hint').textContent = 'یکی از ابزارهای تیم رو انتخاب کن یا یک نمونه رو امتحان کن.';
        preview();
    }
    function route() {
        if (engine.value !== 'auto') return tools.find(t => t.tool === engine.value);
        return resolve(input.value.trim(),who.value);
    }
    const wantsPlan=text=>engine.value==='auto' && /گردش.?کار|فرایند|فرآیند|تیم بساز/.test(text);
    function preview() {
        const task = route();
        el('route-info').textContent = wantsPlan(input.value) ? 'پیشنهاد گردش کار · محلی' : task ? 'ابزار محلی · '+task.label+' · فقط متن پیام' :
            'حالت آفلاین · یک ابزار را انتخاب کن';
        el('refs').querySelector('span').textContent = notes.value.trim() ? 'یادداشت گفتگو · '+notes.value.length.toLocaleString('fa-IR')+' نویسه' : 'یادداشت و فایل متنی';
    }
    function render() {
        const empty = !thread.turns.length;
        el('welcome').hidden = !empty;
        el('chat-title').textContent = title(thread);
        for (const id of ['pin-chat','export-chat','delete-chat']) el(id).hidden = empty;
        el('pin-chat').setAttribute('aria-pressed',thread.pinned);
        el('delete-chat').textContent = 'حذف';
        log.replaceChildren();
        for (const turn of thread.turns) message(turn);
        historyList();
        scroll.scrollTop = scroll.scrollHeight;
    }
    function message(turn) {
        const box = document.createElement('article');
        box.innerHTML = '<p dir="auto"></p><b></b><div dir="auto"></div><div class="actions"></div>';
        box.querySelector('p').textContent = turn.q;
        box.querySelector('b').textContent = turn.by;
        const answer = box.querySelector('div');
        answer.textContent = turn.a;
        const actions = box.lastElementChild;
        actions.append(button('کپی',async e => {
            const b = e.currentTarget;
            try { await navigator.clipboard.writeText(turn.a); b.textContent = 'کپی شد'; }
            catch { el('chat-info').textContent = 'متن را انتخاب و کپی کن.'; }
        },'Copy'),button('ویرایش پرسش',() => {
            input.value = turn.q;
            preview();
            input.focus();
        }),button('سپردن به تیم',() => delegate(turn.q.slice(0,90),turn.a),'UsersRound'));
        if (turn.a.length > 4000) actions.lastChild.disabled = true;
        actions.append(button('افزودن به یادداشت',() => {
            const value = (notes.value+'\n'+turn.a).trim();
            if (value.length > notes.maxLength) {
                el('chat-info').textContent = 'فضای کافی در یادداشت نیست.';
                return;
            }
            notes.value = thread.notes = value;
            save();
            preview();
            el('refs').open = true;
        }));
        log.append(box);
    }
    function send() {
        const q = input.value.trim();
        if (!q) return;
        if(wantsPlan(q)){
            dialog.close();
            window.dispatchEvent(new CustomEvent('nova-request',{detail:q}));
            return;
        }
        const task = route();
        const info = el('chat-info');
        if (!task) {
            info.textContent = 'برای این پیام یک ابزار از فهرست پایین انتخاب کن.';
            return engine.focus();
        }
        info.textContent = task.validate(q);
        if (info.textContent) return;
        thread.turns.push({q, a:task.compute(q), by:task.agent.title+' · '+task.label});
        Object.assign(thread,{notes:notes.value,who:who.value,engine:engine.value});
        chats = [thread,...chats.filter(t => t !== thread)];
        save();
        el('find-chat').value = '';
        el('refs').open = false;
        input.value = '';
        render();
        preview();
        if (innerWidth > 700) input.focus();
    }
    el('chat-form').onsubmit = e => { e.preventDefault(); send(); };
    input.onkeydown = e => {
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && innerWidth > 700) {
            e.preventDefault();
            send();
        }
    };
    el('close-chat').onclick = () => dialog.close();
    el('show-list').onclick = () => dialog.classList.add('listing');
    el('hide-list').onclick = () => dialog.classList.remove('listing');
    el('fresh').onclick = () => { el('find-chat').value = ''; select(fresh()); };
    el('find-chat').oninput = historyList;
    el('pin-chat').onclick = () => { thread.pinned = !thread.pinned; save(); render(); };
    el('delete-chat').onclick = e => {
        if (e.currentTarget.textContent !== 'حذف قطعی؟') {
            e.currentTarget.textContent = 'حذف قطعی؟';
            return;
        }
        chats = chats.filter(t => t !== thread);
        save();
        select(fresh());
    };
    el('export-chat').onclick = () => {
        const link = document.createElement('a');
        link.download = 'nova-chat.txt';
        const text = [thread.notes,...thread.turns.map(t => 'من\n'+t.q+'\n\n'+t.by+'\n'+t.a)].join('\n\n');
        link.href = URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
        link.click();
        setTimeout(()=>URL.revokeObjectURL(link.href),1000);
    };
    who.onchange = () => modes(engine.value);
    engine.onchange = input.oninput = notes.oninput = preview;
    notes.onchange = () => {
        if (thread.turns.length) { thread.notes = notes.value; save(); }
    };
    el('attach').onchange = async e => {
        const file = e.target.files[0];
        e.target.value = '';
        if (!file) return;
        const active = thread;
        try {
            if (file.size > 24000 || !/\.(txt|md|csv)$/i.test(file.name)) throw Error();
            const content = await file.text();
            if (thread !== active) return;
            const value = (notes.value+'\n'+content).trim();
            if (value.length > notes.maxLength || /[\x00\ufffd]/.test(value)) throw Error();
            notes.value = value;
            notes.onchange();
            el('chat-info').textContent = 'متن فایل به یادداشت اضافه شد.';
            preview();
        } catch { el('chat-info').textContent = 'فایل متنی UTF-8 با مجموع یادداشتٔ حداکثر ۶۰۰۰ نویسه انتخاب کن.'; }
    };
    function open() {
        dialog.classList.remove('listing');
        dialog.showModal();
        scroll.scrollTop = scroll.scrollHeight;
        if (innerWidth > 700) input.focus();
    }
    launch.onclick = open;
    desk.onclick = () => {
        select({...fresh(),who:current(),engine:'auto'});
        input.value = byId('ws-chat-input').value;
        preview();
        open();
    };
    select(thread);
}
