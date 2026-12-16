'use strict';

const $ = (selector) => document.querySelector(selector);
const dialog = $('dialog');
const fa = (number) => number.toLocaleString('fa-IR');
function escapeHtml(value) {
    const span = document.createElement('span');
    span.textContent = value;
    return span.innerHTML.replaceAll('"', '&quot;');
}
const icon = (name) => `<svg aria-hidden="true" viewBox="0 0 24 24">${paths[name]}</svg>`;
const button = (action, title, style = 'soft') =>
    `<button class="${style}" data-do="${action}">${title}</button>`;
const pairs = (rows) =>
    rows
        .map(
            ([key, value]) =>
                `<div class="pair"><span>${escapeHtml(key)}</span><b>${escapeHtml(value)}</b></div>`,
        )
        .join('');

const appearance = {
    pargar: ['پرگار', 'FileText', '#8441ed', '#f1e6ff', 'نگارش نامه، خلاصه‌سازی اسناد و ارجاع مکاتبات'],
    didehban: [
        'دیده‌بان',
        'ChartNoAxesColumn',
        '#2079ed',
        '#e0efff',
        'گزارش بودجه و شناسایی تغییرات غیرعادی',
    ],
    hr: ['منابع انسانی', 'UsersRound', '#008f80', '#d5f7ee', 'درخواست مرخصی، رزرو غذا و محاسبه مساعده'],
    portal: ['پرتال', 'PanelsTopLeft', '#e77611', '#ffedd8', 'پیگیری کارتابل، ثبت تصمیم و هماهنگی جلسات'],
    agentic: ['اتوماسیون', 'Workflow', '#dd3685', '#ffe3f2', 'ساخت و آزمون قواعد و اتصال دستیارها به هم'],
};
const agents = SYSTEM_CONFIGS.map((cfg) => {
    const [title, glyph, color, wash, desc] = appearance[cfg.id];
    const style = `style="--tone:${color};--wash:${wash}"`;
    return { ...cfg, title, glyph, desc, style, tile: `<span class="tile" ${style}>${icon(glyph)}</span>` };
});
const tasks = agents.flatMap((agent) =>
    agent.quickPrompts.map((item, i) => ({
        ...item,
        agent,
        keywords: keywords[agent.id][i],
        info: agent.tools.find((t) => t.name === item.tool),
    })),
);
const taskFor = (tool) => tasks.find((t) => t.tool === tool);

document.querySelectorAll('[data-icon]').forEach((el) => (el.outerHTML = icon(el.dataset.icon)));
$('#agents').innerHTML =
    '<small>دستیارهای من</small>' +
    agents
        .map((a) => `<button data-do="agent:${a.id}" ${a.style}>${icon(a.glyph)}${a.title}</button>`)
        .join('');
$('#cards').innerHTML = agents
    .map((a) =>
        button(
            'agent:' + a.id,
            `${a.tile}${icon('ArrowUpLeft')}<strong>${a.title}</strong><small>${a.desc}</small>`,
            'card',
        ),
    )
    .join('');
agents.forEach((a) => $('#scope').add(new Option(a.title, a.id)));

const historyKey = 'office-demo-history-v1';
function loadHistory() {
    try {
        const saved = JSON.parse(sessionStorage.getItem(historyKey));
        if (Array.isArray(saved)) return saved.filter((entry) => taskFor(entry.tool));
    } catch {}
    return [
        'didehban.run_sql_report',
        'cn.contract_summary',
        'food.propose_reserve',
        'abpm.list_my_nodes',
        'abpm.backtest_rule',
    ].map((tool, i) => ({ tool, sample: true, date: Date.now() - [6, 28, 84, 150, 310][i] * 60000 }));
}
let entries = loadHistory();
function saveHistory() {
    try {
        sessionStorage.setItem(historyKey, JSON.stringify(entries));
    } catch {}
}
saveHistory();
function dateLabel(timestamp) {
    const date = new Date(timestamp);
    const day =
        date.toDateString() === new Date().toDateString()
            ? 'امروز'
            : date.toLocaleDateString('fa-IR', { month: 'short', day: 'numeric' });
    return day + '، ' + date.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
}
function rows(limit, filter = '') {
    return (
        entries
            .map((entry, i) => {
                const task = taskFor(entry.tool);
                if (filter && task.agent.id !== filter) return '';
                const status = entry.cancelled
                    ? '<span class="status cancel">لغوشده</span>'
                    : `<span class="status">${icon('Check')}${entry.sample ? 'نمونه' : 'انجام شد'}</span>`;
                return button(
                    'entry:' + i,
                    `${task.agent.tile}<span>${task.label}</span>${status}<time>${dateLabel(entry.date)}</time>`,
                    'row',
                );
            })
            .filter(Boolean)
            .slice(0, limit)
            .join('') || '<p>هنوز فعالیتی ثبت نشده است.</p>'
    );
}
function refresh() {
    const level = getLevelInfo(gameState.xp);
    $('#coins').textContent = fa(gameState.coins) + ' سکه';
    $('#level').textContent = 'سطح ' + fa(level.level) + ' · ' + level.rank;
    $('#rows').innerHTML = rows(5);
}
refresh();
window.addEventListener('pageshow', () => {
    gameState = loadGameState();
    refresh();
});

function show(title, content) {
    dialog.innerHTML = `<div class="heading"><h2 id="title">${title}</h2>
        <button class="close" data-do="close" aria-label="بستن">${icon('X')}</button></div>${content}`;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    (dialog.querySelector('input') || dialog.querySelector('.close')).focus();
}
const matches = (text, scope) => matchOfficeTasks(tasks, text, scope);
function options(list) {
    return (
        list
            .map((t) =>
                button(
                    'task:' + t.tool,
                    `${t.agent.tile}<span>${t.label}
        <small>${t.agent.title} · ${t.writes ? 'نیاز به تأیید' : 'مشاهده نتیجه'} · ${fa(t.reward)} سکه</small></span>${icon('ChevronLeft')}`,
                    'option',
                ),
            )
            .join('') || '<p>ابزاری پیدا نشد. «نامه»، «مرخصی» یا «بودجه» را امتحان کنید.</p>'
    );
}
function search(text = '', scope = '') {
    const agent = agents.find((a) => a.id === scope);
    show(
        agent ? agent.tile + agent.title : 'همه ابزارها',
        `
        <input class="query" type="search" aria-label="جستجوی ابزار" placeholder="جستجوی ابزار یا دستیار…">
        <div id="results"></div>
        ${agent ? button('history:' + scope, 'فعالیت‌های این دستیار', 'link') : ''}`,
    );
    const input = $('.query');
    input.value = text;
    input.oninput = () =>
        ($('#results').innerHTML = options(matches(input.value, scope).map((item) => item.t)));
    input.oninput();
    input.onkeydown = (e) => {
        if (e.key === 'Enter') $('#results button')?.click();
    };
}
$('#request').onsubmit = (e) => {
    e.preventDefault();
    const input = $('#prompt');
    const scope = $('#scope').value;
    if (!input.value.trim()) return input.focus();
    const found = matches(input.value, scope);
    if (!found.length || found[0].score === found[1]?.score) return search(input.value, scope);
    selectTask(found[0].t, input.value.trim());
};

let pendingText = '';
function selectTask(task, text = '') {
    pendingText = text;
    if (!task.writes) return record(task);
    const p = task.preview;
    show(
        p.title,
        `<small>پیش‌نمایش · ${task.agent.title}</small>${text ? `<div class="message">${escapeHtml(text)}</div>` : ''}<p>${p.desc}</p>
        <article>${pairs(p.rows)}</article><small>نسخهٔ نمایشی است. درخواستی به سازمان ارسال نمی‌شود.</small>
        <div class="actions">${button('approve:' + task.tool, 'تأیید و اجرا', 'primary')}${button('cancel:' + task.tool, 'انصراف')}</div>`,
    );
}
function record(task, cancelled = false) {
    let reward = 0;
    if (!cancelled) {
        gameState = loadGameState();
        reward = task.reward + (task.writes ? 20 : 0);
        for (const id of [task.questId, task.writes && 'q_hitl']) {
            const quest = QUEST_DEFINITIONS.find((q) => q.id === id);
            if (quest && !gameState.completedQuests.includes(id)) {
                gameState.completedQuests.push(id);
                reward += quest.reward;
            }
        }
        gameState.coins += reward;
        gameState.xp += Math.round(reward * 1.5);
        saveGameState();
        if (pendingText) $('#prompt').value = '';
    }
    entries.unshift({ tool: task.tool, date: Date.now(), cancelled, reward });
    entries.length = Math.min(entries.length, 100);
    saveHistory();
    refresh();
    result(entries[0], pendingText);
    pendingText = '';
}
function details(card) {
    if (!card) return '';
    let body = '';
    if (card.type === 'letter') body = `<small>${card.meta}</small><p>${card.body}</p>`;
    if (card.items) body = pairs(card.items);
    if (card.bars)
        body = card.bars
            .map(
                (bar) =>
                    pairs([[bar.name, fa(bar.pct) + '٪']]) +
                    `<progress aria-label="${bar.name}" max="100" value="${bar.pct}" style="accent-color:${bar.pct > 100 ? '#df4763' : '#6747ed'}"></progress>`,
            )
            .join('');
    return `<article><b>${card.title}</b>${body}</article>`;
}
function result(entry, text = '') {
    const t = taskFor(entry.tool);
    const next = t.handoffTo && agents.find((a) => a.id === t.handoffTo);
    show(
        t.label,
        `<small>${t.agent.title} · ${dateLabel(entry.date)} · نمایشی</small>
        <div class="message">${escapeHtml(text || t.prompt)}</div>
        ${
            entry.cancelled
                ? '<p>درخواست لغو شد.</p>'
                : `<section id="answer"><p>${t.reply}</p>
        ${details(t.richCard)}${t.preview ? pairs(t.preview.rows) : ''}</section>
        ${entry.reward ? '<small>' + fa(entry.reward) + ' سکه دریافت کردی.</small>' : ''}`
        }
        <div class="actions">${button('agent:' + t.agent.id, 'کار جدید', 'primary')}
        ${entry.cancelled ? button('task:' + t.tool, 'بازبینی') : button('copy', icon('Copy') + 'کپی نتیجه')}
        ${next && !entry.cancelled ? button('agent:' + next.id, 'ورود به ' + next.title) : ''}</div>`,
    );
}
function historyView(filter = '') {
    show(
        'تاریخچه فعالیت‌ها',
        `<small>فعالیت‌های نمایشی این زبانه، شامل نمونه‌های اولیه</small>
        <select class="query" aria-label="فیلتر دستیار"><option value="">همه دستیارها</option>
        ${agents.map((a) => `<option value="${a.id}">${a.title}</option>`).join('')}</select>
        <div id="past"></div>${entries.length ? button('clear', 'پاک کردن تاریخچه', 'link') : ''}`,
    );
    $('.query').value = filter;
    $('.query').onchange = () => ($('#past').innerHTML = rows(100, $('.query').value));
    $('.query').onchange();
}
function store() {
    show(
        icon('Gift') + 'هدایای سازمانی',
        `<b>موجودی شما · ${fa(gameState.coins)} سکه</b>
        <div class="actions">${button('wallet', 'هدایای من')}${button('quests', 'مأموریت‌ها')}</div>
        ${COMPANY_OFFERS.map(
            (o) => `<article><strong>${o.title}</strong><p>${o.desc}</p>
        <button class="soft" data-do="offer:${o.id}" ${gameState.coins < o.cost ? 'disabled' : ''}>
        ${fa(o.cost)} سکه · ${gameState.coins < o.cost ? 'موجودی ناکافی' : 'دریافت هدیه'}</button></article>`,
        ).join('')}`,
    );
}
function redeem(offer) {
    gameState = loadGameState();
    if (gameState.coins < offer.cost) return store();
    gameState.coins -= offer.cost;
    gameState.redeemed.unshift({
        id: offer.id,
        title: offer.title,
        cost: offer.cost,
        code: 'ORG-' + Math.floor(1000 + Math.random() * 9000),
        date: dateLabel(Date.now()),
    });
    saveGameState();
    refresh();
    wallet();
}
function wallet() {
    show(
        'هدایای من',
        (gameState.redeemed
            .map(
                (o) => `<article>${escapeHtml(o.title)}
        ${pairs([
            ['کد نمایشی', o.code],
            ['زمان دریافت', o.date],
        ])}</article>`,
            )
            .join('') || '<p>هنوز هدیه‌ای دریافت نکردی.</p>') + button('store', 'مشاهده هدایا'),
    );
}
function quests() {
    const level = getLevelInfo(gameState.xp);
    show(
        'مأموریت‌ها و امتیازها',
        `<b>${$('#level').textContent}</b>
        <progress aria-label="پیشرفت سطح" max="100" value="${level.pct}"></progress>
        ${QUEST_DEFINITIONS.map((q, i) =>
            button(
                ['agent:pargar', 'agent:didehban', 'search', 'spatial'][i],
                icon(gameState.completedQuests.includes(q.id) ? 'Check' : 'Target') +
                    `<span>${q.title}
            <small>${fa(q.reward)} سکه · ${gameState.completedQuests.includes(q.id) ? 'تکمیل شد' : i === 3 ? 'در نمای سه‌بعدی' : 'در دسترس'}</small></span>`,
                'option',
            ),
        ).join('')}
        ${button('store', 'هدایای سازمانی', 'primary')}`,
    );
}
function menu(isOpen) {
    document.body.classList.toggle('open', isOpen);
    $('.mobile').setAttribute('aria-expanded', String(isOpen));
    $('main').inert = $('header').inert = isOpen;
    if (isOpen) $('.current').focus();
    else $('.mobile').focus();
}
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !dialog.open && document.body.classList.contains('open')) menu(false);
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (document.body.classList.contains('open')) menu(false);
        search();
    }
});
matchMedia('(max-width:1050px)').onchange = () => {
    if (document.body.classList.contains('open')) menu(false);
};
document.addEventListener('click', async (event) => {
    const control = event.target.closest('[data-do]');
    if (!control) return;
    const [action, id] = control.dataset.do.split(':');
    if (document.body.classList.contains('open')) menu(false);
    const offer = COMPANY_OFFERS.find((o) => o.id === id);
    switch (action) {
        case 'menu':
            return menu(true);
        case 'close':
            return dialog.close();
        case 'home':
            return window.scrollTo(0, 0);
        case 'search':
            return search();
        case 'agent':
            return search('', id);
        case 'task':
            return selectTask(taskFor(id));
        case 'approve':
            return record(taskFor(id));
        case 'cancel':
            return record(taskFor(id), true);
        case 'history':
            return historyView(id);
        case 'entry':
            return result(entries[id]);
        case 'clear':
            return show(
                'تاریخچه پاک شود؟',
                '<p>همه فعالیت‌های این زبانه پاک می‌شوند. سکه‌ها و هدایا باقی می‌مانند.</p><div class="actions">' +
                    button('erase', 'پاک کردن', 'primary') +
                    button('history', 'انصراف') +
                    '</div>',
            );
        case 'erase':
            entries = [];
            saveHistory();
            refresh();
            return historyView();
        case 'copy':
            try {
                await navigator.clipboard.writeText($('#answer').innerText);
                control.textContent = 'کپی شد';
            } catch {
                const range = document.createRange();
                range.selectNodeContents($('#answer'));
                getSelection().removeAllRanges();
                getSelection().addRange(range);
                control.textContent = 'متن انتخاب شد';
            }
            return;
        case 'store':
            return store();
        case 'offer':
            return show(
                'دریافت هدیه',
                `<p>${offer.title}</p><p>${fa(offer.cost)} سکه از موجودی نمایشی کم می‌شود.</p>
            <div class="actions">${button('redeem:' + id, 'تأیید', 'primary')}${button('store', 'انصراف')}</div>`,
            );
        case 'redeem':
            return redeem(offer);
        case 'wallet':
            return wallet();
        case 'quests':
            return quests();
        case 'spatial':
            return location.assign('index.html?demo=office');
        case 'help':
            return show(
                'راهنمای میز کار',
                `<p>درخواستت را بنویس یا از کارت هر دستیار، کار موردنظر را انتخاب کن. با <bdi>Ctrl + K</bdi> هم می‌توانی بین همه ابزارها جستجو کنی.</p>
            <p>برای کارهایی مثل مرخصی و رزرو غذا، اول جزئیات را بررسی کن و بعد تصمیم بگیر.</p>
            <p>این نسخه با پاسخ‌های آماده کار می‌کند. هیچ عملیاتی در سامانه‌های سازمان ثبت نمی‌شود. تاریخچه مخصوص همین زبانه است و سکه‌ها و هدایا در مرورگر ذخیره می‌شوند.</p>${button('search', 'دیدن ابزارها', 'primary')}`,
            );
    }
});
