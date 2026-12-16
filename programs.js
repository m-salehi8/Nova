// Daily reminders belong to the signed-in portal user or to the offline browser's workspace.
// Local rules only offer a follow-up. They never grant approval or run a task on their own.
function createPrograms({ portal, workspaceKey, follow }) {
    const get = (id) => document.getElementById(id);
    const panel = get('plans');
    const form = get('schedule-form');
    const fields = form.elements;
    const list = get('schedule-list');
    const error = panel.querySelector('.problem');
    const key = 'office-programs-' + workspaceKey;
    const notice = get('plan-notice');
    const alerts = [];
    const tasks = new Map();
    const local = { reminders: [], rules: [] };
    const icon = (name) => `<svg class="line-icon" aria-hidden="true" viewBox="0 0 24 24">${paths[name]}</svg>`;
    let mode = 'reminders';
    let editing;
    let pending = false;
    let revision = 0;

    for (const agent of SYSTEM_CONFIGS) {
        for (const task of agent.quickPrompts) {
            tasks.set(task.tool, { ...task, agent });
            for (const select of [fields.source, fields.target]) {
                select.add(new Option(task.label, task.tool));
            }
        }
    }
    if (!portal) {
        try {
            const saved = JSON.parse(localStorage.getItem(key));
            if (Array.isArray(saved?.reminders)) local.reminders = saved.reminders;
            if (Array.isArray(saved?.rules)) local.rules = saved.rules;
        } catch { /* Private browsing can block storage. */ }
    }

    function save() {
        try {
            localStorage.setItem(key, JSON.stringify(local));
        } catch {
            error.textContent = 'ذخیرهٔ دائمی ممکن نیست. تغییرات فقط تا بستن صفحه باقی می‌مانند.';
        }
    }

    function displayNotice() {
        const next = alerts[0];
        notice.hidden = !next;
        if (!next) return;
        notice.querySelector('strong').textContent = next.title;
        notice.querySelector('p').textContent = next.text;
        get('follow-up').hidden = !next.task;
    }
    get('dismiss-note').onclick = () => { alerts.shift(); displayNotice(); };
    get('follow-up').onclick = () => {
        if (follow(alerts[0].task)) get('dismiss-note').click();
    };

    function onResult(tool, cancelled) {
        const outcome = cancelled ? 'cancelled' : 'done';
        for (const rule of local.rules) {
            if (!rule.enabled || rule.source !== tool || rule.outcome !== outcome) continue;
            const task = tasks.get(rule.target);
            if (task) alerts.push({ title: 'پیشنهاد قاعده', text: task.label, task });
        }
        displayNotice();
    }

    function nextTime(time, now = new Date()) {
        const [hour, minute] = time.split(':').map(Number);
        const next = new Date(now);
        next.setHours(hour, minute, 0, 0);
        if (next <= now) next.setDate(next.getDate() + 1);
        return next.getTime();
    }

    function checkDue() {
        const now = new Date();
        let changed = false;
        for (const reminder of local.reminders) {
            if (!reminder.enabled || !(reminder.next <= now)) continue;
            alerts.push({ title: 'یادآور روزانه', text: reminder.title });
            reminder.next = nextTime(reminder.time, now);
            changed = true;
        }
        if (changed) {
            save();
            displayNotice();
        }
    }
    if (!portal) {
        checkDue();
        setInterval(checkDue, 15000);
        document.addEventListener('visibilitychange', () => { if (!document.hidden) checkDue(); });
    }

    function edit(item) {
        editing = item?.id;
        error.textContent = '';
        form.reset();
        if (item) {
            for (const name of ['source', 'target', 'outcome', 'time', 'title']) {
                if (item[name] != null) fields[name].value = item[name];
            }
        } else if (fields.target.options.length > 1) fields.target.selectedIndex = 1;
        get('cancel-edit').hidden = get('remove-plan').hidden = !item;
        form.querySelector('.primary span').textContent = item
            ? 'ذخیره تغییرات' : mode === 'rules' ? 'افزودن قاعده' : 'افزودن یادآور';
        if (item) {
            const input = mode === 'rules' ? fields.source : fields.title;
            input.focus();
            input.scrollIntoView({ block: 'nearest' });
        }
    }

    function render(items) {
        list.replaceChildren();
        const rules = mode === 'rules';
        if (!items.length) {
            const empty = document.createElement('p');
            empty.textContent = rules ? 'هنوز قاعده‌ای ندارید.' : 'هنوز یادآوری ندارید. اولین یادآور روزانه را بسازید.';
            list.append(empty);
        }
        for (const item of items) {
            const row = document.createElement('div');
            row.className = 'plan-row';
            const mark = rules ? 'Workflow' : /ناهار|غذا/.test(item.title) ? 'Meal' : 'Inbox';
            row.innerHTML = `<i class="plan-mark ${mark}">${icon(mark)}</i><div><strong></strong><p></p></div>`;
            const title = row.querySelector('strong');
            const detail = row.querySelector('p');
            let available = true;
            if (rules && portal) {
                title.textContent = item.title;
                detail.textContent = [item.status === 'active' ? 'فعال' : 'لغو شده',
                    { shadow: 'آزمایشی', suggest: 'پیشنهاد', auto: 'خودکار' }[item.mode],
                    ...(item.conditions || [])].join(' · ');
            } else if (rules) {
                const source = tasks.get(item.source);
                const target = tasks.get(item.target);
                available = !!source && !!target;
                title.textContent = target?.label || 'ابزار از دفتر حذف شده است';
                detail.textContent = available
                    ? `بعد از ${item.outcome === 'done' ? 'انجام' : 'لغو'} «${source.label}» پیشنهاد شود`
                    : 'برای فعال‌سازی، ابزارهای قاعده را ویرایش کنید.';
            } else {
                title.textContent = item.title;
                detail.textContent = 'هر روز · ' + item.time.replace(/\d/g, (n) => '۰۱۲۳۴۵۶۷۸۹'[n]);
            }
            if (!(portal && rules)) {
                const toggle = document.createElement('button');
                toggle.type = 'button';
                toggle.setAttribute('role', 'switch');
                toggle.setAttribute('aria-checked', !!item.enabled && available);
                toggle.setAttribute('aria-label', title.textContent);
                toggle.disabled = !available;
                toggle.onclick = () => change(item.id, { enabled: !item.enabled });
                const pencil = document.createElement('button');
                pencil.setAttribute('aria-label', 'ویرایش ' + title.textContent);
                pencil.innerHTML = icon('Pencil');
                pencil.onclick = () => edit(item);
                row.append(toggle, pencil);
            }
            list.append(row);
        }
    }

    async function show(tab) {
        const current = ++revision;
        mode = tab;
        const rules = tab === 'rules';
        get('rule-tab').setAttribute('aria-pressed', rules);
        get('reminder-tab').setAttribute('aria-pressed', !rules);
        get('rule-fields').hidden = !rules;
        get('reminder-fields').hidden = rules;
        fields.title.disabled = fields.time.disabled = rules;
        get('manage-rules').hidden = !(portal && rules);
        const tooFew = !portal && rules && tasks.size < 2;
        form.hidden = !!(portal && rules);
        form.querySelector('.primary').disabled = tooFew;
        get('schedule-note').textContent = rules
            ? portal ? 'شرط‌ها و حالت اجرا از قواعد شخصی شما در پرتال خوانده می‌شوند.' : 'قاعده فقط کار بعدی را پیشنهاد می‌دهد. اجرای آن با شماست.'
            : portal ? 'اعلان درون پرتال، هر روز به وقت تهران، حتی وقتی دفتر بسته است.'
                : 'به وقت دستگاه شما · داخل دفتر در این مرورگر یا در اولین بازدید بعدی';
        if (tooFew) get('schedule-note').textContent = 'برای ساخت قاعده، از بخش مدیریت فضای کاری حداقل دو خدمت به دفتر اضافه کنید.';
        edit();
        if (!portal) {
            if (!rules) local.reminders.sort((a, b) => a.time.localeCompare(b.time));
            render(local[mode]);
            return;
        }
        list.textContent = 'در حال دریافت…';
        try {
            const items = rules ? (await portal.rules()).rules : await portal.reminders();
            if (revision === current) render(items);
        } catch (exc) {
            if (revision === current) list.textContent = exc.message;
        }
    }

    async function change(id, values) {
        if (pending) return;
        pending = true;
        const tab = mode;
        error.textContent = '';
        try {
            if (portal) {
                await portal.reminders(id, { method: !values ? 'DELETE' : id ? 'PATCH' : 'POST', body: values });
            } else {
                const items = local[tab];
                if (!values) local[tab] = items.filter((item) => item.id !== id);
                else {
                    const item = items.find((item) => item.id === id);
                    const data = { enabled: true, id: Date.now(), ...item, ...values };
                    if (tab === 'reminders' && (!item || item.time !== data.time || !item.enabled)) {
                        data.next = nextTime(data.time);
                    }
                    if (item) Object.assign(item, data);
                    else items.push(data);
                }
            }
            if (tab === mode) await show(tab);
            if (!portal) save();
        } catch (exc) {
            error.textContent = exc.message;
        } finally {
            pending = false;
        }
    }

    form.onsubmit = (event) => {
        event.preventDefault();
        if (mode === 'rules') {
            const [source, outcome, target] = [fields.source.value, fields.outcome.value, fields.target.value];
            if (!source || !target || source === target) {
                error.textContent = 'دو خدمت متفاوت را برای شرط و پیشنهاد انتخاب کنید.';
                return;
            }
            if (local.rules.some((r) => r.id !== editing && r.source === source && r.outcome === outcome && r.target === target)) {
                error.textContent = 'این قاعده را قبلاً ساخته‌اید.';
                return;
            }
            change(editing, { source, outcome, target });
        } else {
            const title = fields.title.value.trim();
            if (!title) { error.textContent = 'عنوان یادآور را وارد کنید.'; return; }
            change(editing, { title, time: fields.time.value });
        }
    };
    get('cancel-edit').onclick = () => edit();
    get('remove-plan').onclick = () => {
        if (confirm(mode === 'rules' ? 'این قاعده حذف شود؟' : 'این یادآور حذف شود؟')) change(editing, null);
    };
    get('btn-plans').onclick = () => { show('reminders'); panel.showModal(); };
    get('reminder-tab').onclick = () => show('reminders');
    get('rule-tab').onclick = () => show('rules');
    get('manage-rules').onclick = () => portal.manageRules();
    document.querySelectorAll('[data-close]').forEach((button) => {
        button.onclick = () => button.closest('dialog').close();
    });
    return { onResult };
}
