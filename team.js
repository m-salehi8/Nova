// The standalone studio uses the same seats and skills for the board and 3D room.
function installTeam({ library, layouts, active, key }, agents, nova, escape, currentAgent) {
    const get = id => document.getElementById(id);
    const icon = name => `<svg class="line-icon" aria-hidden="true" viewBox="0 0 24 24">${paths[name]}</svg>`;
    const avatar = a => `<i class="bot-face ${a.id}"><svg viewBox="0 0 32 32" aria-hidden="true">
        <path d="M16 9V5M3 16v6m26-6v6" stroke-width="3"/><circle cx="16" cy="4" r="2"/>
        <rect x="6" y="9" width="20" height="17" rx="6" fill="white"/>
        <path d="M12 15v2m8-2v2M14 21q2 2 4 0"/></svg></i>`;
    const num = n => n.toLocaleString('fa-IR');
    const storage = 'nova-team-tasks-v1-' + (active?.id || 'main');
    const statuses = ['در صف', 'بازبینی', 'انجام‌شده'];
    const launch = document.createElement('button');
    launch.id = 'open-team';
    launch.innerHTML = icon('UsersRound') + '<span>تیم من</span>';
    launch.setAttribute('aria-label', 'تیم من');
    launch.setAttribute('aria-haspopup', 'dialog');
    document.querySelector('.views').append(launch);
    get('btn-build').innerHTML = icon('UsersRound') + 'مدیریت تیم‌ها';
    get('nova-help').querySelector('[data-next=tools]').insertAdjacentHTML('beforebegin',
        '<button data-next="open-team">تقسیم کار بین اعضا</button>');
    const panel = document.createElement('dialog');
    panel.id = 'team';
    panel.setAttribute('aria-labelledby', 'team-title');
    panel.innerHTML = `<div class="team-head"><strong id="team-title">${icon('UsersRound')} تیم من</strong>
        <button data-op="close" aria-label="بستن">${icon('X')}</button></div>
        <div class="team-body"><aside></aside><section></section></div><div role="alert"></div>`;
    document.body.append(panel);
    const side = panel.querySelector('aside');
    const main = panel.querySelector('section');
    const error = message => { panel.querySelector('[role=alert]').textContent = message; };
    const member = id => agents.find(a => a.id === id) || library.find(a => a.id === id);
    const skill = job => library.find(a => a.id === job.owner)?.quickPrompts.find(q => q.tool === job.tool);
    let tasks = [];
    let filter = -1;
    let owner = '';
    let saved;
    try {
        saved = localStorage.getItem(storage);
        tasks = JSON.parse(saved || '[]');
        if (!Array.isArray(tasks) || tasks.some(t => !Number.isSafeInteger(t?.id) ||
            !skill(t) || ![0,1,2].includes(t.state) || typeof t.brief !== 'string' ||
            typeof t.title !== 'string' || (t.state && typeof t.output !== 'string'))) throw Error();
    } catch {
        saved = undefined;
        tasks = [];
    }
    function badges() {
        for (const a of agents) {
            const pill = document.querySelector(`[data-agent="${a.id}"] .status-pill`);
            if (!pill) continue;
            const count = tasks.filter(t => t.owner === a.id && t.state !== 2).length;
            pill.querySelector('.task-count')?.remove();
            if (count) pill.insertAdjacentHTML('beforeend', `<b class="task-count">${num(count)}</b>`);
        }
    }
    function save(next) {
        try {
            if (saved === undefined) {
                error('خواندن کارهای ذخیره‌شده ممکن نیست. داده‌های قبلی تغییر نکرد.');
                return false;
            }
            if (localStorage.getItem(storage) !== saved) {
                error('فهرست کارها تغییر کرده. صفحه را دوباره بارگذاری کن.');
                return false;
            }
            const value = JSON.stringify(next);
            localStorage.setItem(storage, value);
            saved = value;
        } catch {
            error('ذخیره در مرورگر ممکن نیست. تغییری ثبت نشد.');
            return false;
        }
        tasks = next;
        badges();
        return true;
    }
    function activate(id, list = layouts, plan) {
        try {
            const current = JSON.parse(localStorage.getItem(key) || '{}');
            if (JSON.stringify(current.layouts || []) !== JSON.stringify(layouts) ||
                (id === active?.id && localStorage.getItem(storage) !== saved)) {
                error('تیم‌ها یا کارها تغییر کرده‌اند. صفحه را دوباره بارگذاری کن.');
                return;
            }
            localStorage.setItem(key, JSON.stringify({ active: id, layouts: list }));
            if(plan) {
                sessionStorage.setItem('nova-journeys-v1-nova-'+id,JSON.stringify({draft:plan,runs:[]}));
                sessionStorage.setItem('nova-open-plan',String(id));
            } else sessionStorage.setItem('nova-open-team', 'yes');
            location.reload();
        } catch { error('ذخیرهٔ تیم در مرورگر ممکن نیست.'); }
    }
    function start(content, editing = false) {
        error('');
        panel.classList.toggle('editing', editing);
        main.innerHTML = content;
        main.scrollTop = 0;
        panel.querySelector('.team-body').scrollTop = 0;
        main.querySelector('h2')?.focus({ preventScroll: true });
    }
    const back = `<button type="button" data-op="back">${icon('ChevronLeft')} بازگشت</button>`;
    function board() {
        const visible = tasks.filter(t => !owner || t.owner === owner);
        side.innerHTML = `<select aria-label="تیم فعال"><option value="">تیم نوا</option>
            ${layouts.map(w => `<option value="${w.id}" ${active === w ? 'selected' : ''}>${escape(w.name)}</option>`).join('')}</select>
            <div class="team-buttons">${active ? `<button data-op="edit">${icon('Pencil')}ویرایش تیم</button>` : ''}
            <button data-op="create">${icon('Plus')}تیم جدید</button></div>
            <h3>اعضای تیم</h3><div class="members">${agents.map(a => {
                const count = tasks.filter(t => t.owner === a.id && t.state !== 2).length;
                return `<button data-op="member" data-id="${a.id}" aria-pressed="${a.id === owner}">
                    ${avatar(a)}<span>${a.title}<small>${num(count)} کار باز</small></span></button>`;
            }).join('')}</div>`;
        const rows = visible.filter(t => filter === -1 || t.state === filter);
        start(`<div class="team-buttons"><h2 tabindex="-1">تقسیم کار</h2>
            <button class="cta" data-op="add">${icon('Plus')}کار جدید</button></div>
            ${owner ? `<button data-op="clear">${icon('X')}کارهای ${member(owner).title}</button>` : ''}
            <div class="filters">${['همه', ...statuses].map((s,i) =>
                `<button data-op="filter" data-id="${i-1}" aria-pressed="${filter === i-1}">${s} · ${num(i ? visible.filter(t => t.state === i-1).length : visible.length)}</button>`).join('')}</div>
            ${rows.filter(t => !t.state).length > 1 ? `<button data-op="batch">${icon('Workflow')} اجرای ${num(rows.filter(t => !t.state).length)} کار در صف</button>` : ''}
            ${rows.map(t => `<div class="job">
                <button class="job-title" data-op="view" data-id="${t.id}">${avatar(member(t.owner))}
                <span>${skill(t).label}<small>${member(t.owner).title} · ${escape(t.title)}</small></span></button>
                <small class="state s${t.state}">${statuses[t.state]}</small>
                <button data-op="${t.state ? 'view' : 'run'}" data-id="${t.id}" class="${t.state ? '' : 'cta'}">${['اجرا','بررسی','مشاهده'][t.state]}</button></div>`).join('')}
            ${rows.length ? '' : `<div class="team-empty">${icon('UsersRound')}<h3>${tasks.length ? 'در این بخش کاری نیست' : 'اولین کار را به تیم بسپار'}</h3>
                <p>یک موضوع بنویس و برای هر عضو خروجی دلخواهت را انتخاب کن.</p>
                <button data-op="add">واگذاری کار ${icon('ArrowLeft')}</button></div>`}
            <p class="privacy">کارها و خروجی‌ها فقط در همین مرورگر ذخیره می‌شوند.</p>`);
    }
    function editor(item, proposal) {
        start(`<form><div class="team-buttons"><h2 tabindex="-1">${item ? 'ویرایش تیم' : 'تیم جدید'}</h2>${back}</div>
            <label>نام تیم<input name="teamName" maxlength="32" required placeholder="مثلاً تیم تولید محتوا"></label>
            <h3>اعضا و مهارت‌ها</h3><p>برای افزودن هر عضو، یک یا چند مهارت او را انتخاب کن.</p>
            ${library.map(a => `<div class="pick-row"><strong>${avatar(a)}${a.title}</strong><div>
                ${a.quickPrompts.map(q => `<label><input type="checkbox" name="tools" value="${q.tool}"
                    ${item?.tools.includes(q.tool) ? 'checked' : ''}>${q.label}</label>`).join('')}
                <input type="text" name="name-${a.id}" maxlength="14" placeholder="نام دلخواه عضو (اختیاری)" aria-label="نام عضو ${a.title}"></div></div>`).join('')}
            <div class="team-buttons"><button class="cta">ذخیره و ورود به تیم</button></div></form>`, true);
        const form = main.querySelector('form');
        form.elements.teamName.value = item?.name || proposal?.name || '';
        if(proposal) for(const field of form.querySelectorAll('[name=tools]'))field.checked=proposal.skills.includes(field.value);
        for (const agent of library) {
            form.elements['name-' + agent.id].value = item?.names?.[agent.id] || '';
        }
        form.onsubmit = e => {
            e.preventDefault();
            const name = form.elements.teamName.value.trim();
            const tools = new FormData(form).getAll('tools');
            if (!name || !tools.length) return error('نام تیم و حداقل یک مهارت را مشخص کن.');
            if (name === 'تیم نوا' || layouts.some(w => w !== item && w.name === name)) return error('نام دیگری برای تیم انتخاب کن.');
            if (item && tasks.some(t => t.state !== 2 && !tools.includes(t.tool))) return error('مهارتی که کار باز دارد قابل حذف نیست. ابتدا کار را جابه‌جا یا حذف کن.');
            const names = {};
            const used = new Set();
            for (const agent of library) {
                if (!agent.quickPrompts.some(q => tools.includes(q.tool))) continue;
                const nickname = form.elements['name-' + agent.id].value.trim();
                if (nickname && !validMemberName(nickname)) return error('نام عضو را با حروف، عدد، فاصله یا خط تیره بنویس.');
                if (used.has(nickname || agent.title)) return error('برای اعضا نام‌های متفاوت انتخاب کن.');
                used.add(nickname || agent.title);
                if (nickname) names[agent.id] = nickname;
            }
            const id = item?.id || Date.now();
            if(proposal && proposal.skills.some(skill=>!tools.includes(skill)))return error('این گردش کار به مهارت‌های پیشنهادی نیاز دارد. ابتدا مراحل را تغییر بده.');
            activate(id, [...layouts.filter(w => w !== item), { id, name, tools, names }], proposal?.plan);
        };
    }
    function assign(job, source) {
        const initial = job?.owner || owner;
        start(`<form><div class="team-buttons"><h2 tabindex="-1">${job ? 'ویرایش و واگذاری مجدد' : source ? 'سپردن خروجی به همکار' : 'کار جدید'}</h2>${back}</div>
            <label>عنوان کار<input required name="title" maxlength="90" placeholder="مثلاً معرفی محصول جدید"></label>
            <label>موضوع، متن یا عددهای ورودی<textarea required name="brief" maxlength="4000" rows="3" placeholder="متنی که هر عضو باید روی آن کار کند"></textarea></label>
            <h3>${job ? 'مسئول کار' : 'چه کسانی روی این موضوع کار کنند؟'}</h3>
            <div class="members">${agents.map(a => `<label>${avatar(a)}${a.title}<input type="${job ? 'radio' : 'checkbox'}"
                name="owners" value="${a.id}" ${initial === a.id ? 'checked' : ''}></label>`).join('')}</div>
            <div class="skills">${agents.map(a => `<div hidden><label>${a.title} · خروجی مورد انتظار<select name="${a.id}">
                ${a.quickPrompts.map(q => `<option value="${q.tool}" ${q.tool === job?.tool ? 'selected' : ''}>${q.label}</option>`).join('')}</select></label>
                ${job ? '' : `<details><summary>ورودی جدا برای ${a.title}</summary><textarea name="input-${a.id}" maxlength="4000" aria-label="ورودی ${a.title}" placeholder="اگر خالی بماند از ورودی مشترک استفاده می‌شود"></textarea></details>`}
                </div>`).join('')}</div>
            <p>برای هر عضو یک کار مستقل در صف ثبت می‌شود. اجرای ابزارها محلی است.</p>
            <div class="submit-job"><button class="cta">واگذاری کار</button></div></form>`, true);
        const form = main.querySelector('form');
        form.elements.title.value = job?.title || source?.title || '';
        form.elements.brief.value = job?.brief || source?.output || get('request-input').value;
        function update() {
            const selected = new FormData(form).getAll('owners');
            agents.forEach(a => form.elements[a.id].closest(".skills > div").hidden = !selected.includes(a.id));
            form.querySelector('.cta').textContent = selected.length ? 'واگذاری به ' + num(selected.length) + ' عضو' : 'واگذاری کار';
            error('');
        }
        form.onchange = update;
        update();
        form.onsubmit = e => {
            e.preventDefault();
            const data = new FormData(form);
            const title = data.get('title').trim();
            const brief = data.get('brief').trim();
            const selected = data.getAll('owners');
            if (!title || !brief || !selected.length) return error('عنوان، ورودی و حداقل یک مسئول را مشخص کن.');
            const batch = selected.map((id, i) => ({ id: job?.id || Date.now() * 10 + i,
                title, brief:data.get('input-' + id)?.trim() || brief, owner:id, tool:data.get(id), state:0 }));
            for (const task of batch) {
                const problem = skill(task).validate(task.brief);
                if (problem) return error(problem);
            }
            if (save([...batch, ...tasks.filter(t => t !== job)])) {
                owner = '';
                filter = 0;
                board();
            }
        };
    }
    function view(job) {
        start(`<div class="team-buttons"><h2 tabindex="-1">${escape(job.title)}</h2>${back}</div>
            <strong>${avatar(member(job.owner))}${member(job.owner).title} · ${skill(job).label}
            <small class="state s${job.state}">${statuses[job.state]}</small></strong>
            <h3>ورودی کار</h3><div class="job-text">${escape(job.brief)}</div>
            ${job.state ? `<h3>خروجی</h3><div class="job-text">${escape(job.output)}</div>` : ''}
            <div class="team-buttons" data-id="${job.id}">
            ${job.state === 2 ? '' : `<button class="cta" data-op="${job.state ? 'approve' : 'run'}">${job.state ? 'تأیید و تکمیل' : 'اجرای کار'}</button>
                <button data-op="change">ویرایش و ارجاع</button>`}
            ${job.state ? '<button data-op="handoff">سپردن خروجی به همکار</button>' : ''}
            <button data-op="remove">حذف</button></div>`, true);
    }
    function run(job) {
        const output = skill(job).compute('موضوع: ' + job.brief);
        if (!output || skill(job).validate(job.brief)) {
            assign(job);
            return error(output || 'ورودی قابل پردازش نیست.');
        }
        const next = { ...job, output, state:1 };
        if (save(tasks.map(t => t === job ? next : t))) {
            filter = 1;
            view(next);
        }
    }
    side.onchange = e => activate(Number(e.target.value) || null);
    panel.onclick = e => {
        const button = e.target.closest('[data-op]');
        if (!button) return;
        const id = button.closest('[data-id]')?.dataset.id;
        const job = tasks.find(t => t.id === Number(id));
        switch (button.dataset.op) {
            case 'close': return panel.close();
            case 'create': return editor(null);
            case 'edit': return editor(active);
            case 'member': owner = owner === id ? '' : id; filter = -1; break;
            case 'clear': owner = ''; break;
            case 'filter': filter = Number(id); break;
            case 'add': return assign();
            case 'change': return assign(job);
            case 'handoff': owner = ''; return assign(null, job);
            case 'batch': {
                const next = tasks.map(t => t.state || (owner && owner !== t.owner) ? t :
                    { ...t, state:1, output:skill(t).compute('موضوع: ' + t.brief) });
                if (!save(next)) return;
                filter = 1;
                break;
            }
            case 'run': return run(job);
            case 'view': return view(job);
            case 'approve':
                if (!save(tasks.map(t => t === job ? { ...job, state:2 } : t))) return;
                filter = -1;
                nova.say('کار تأیید شد!', 'done');
                break;
            case 'remove':
                button.textContent = 'حذف قطعی کار؟';
                button.dataset.op = 'confirm';
                return;
            case 'confirm':
                if (!save(tasks.filter(t => t !== job))) return;
                break;
        }
        board();
    };
    const desk = document.createElement('button');
    desk.id = 'desk-jobs';
    desk.innerHTML = icon('UsersRound') + ' کارهای این عضو و واگذاری کار';
    get('ws-quick-chips').parentElement.prepend(desk);
    desk.onclick = () => {
        owner = currentAgent();
        filter = -1;
        board();
        panel.showModal();
    };
    window.addEventListener('nova-team-proposal', e=>{
        owner=''; filter=-1; board(); editor(null,e.detail); panel.showModal();
    });
    launch.onclick = get('btn-build').onclick = () => {
        owner = '';
        filter = -1;
        board();
        panel.showModal();
    };
    badges();
    try {
        if (sessionStorage.getItem('nova-open-team')) {
            sessionStorage.removeItem('nova-open-team');
            launch.click();
        }
    } catch { /* In-memory navigation is still available. */ }
    return (title, output) => {
        owner = '';
        filter = -1;
        assign(null, { title, output });
        panel.showModal();
    };
}
