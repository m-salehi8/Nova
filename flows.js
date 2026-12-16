// Local tools share the same brief. Keep drafts and recent runs in tab memory only.
function installFlows(agents, nova, escape) {
    const tools = new Map(agents.flatMap(agent => agent.quickPrompts.map(q =>
        [q.tool, { ...q, agent: agent.title, kind: agent.id }])));
    const templates = [
        ['معرفی محصول', 'هویت بصری و محتوای معرفی', 'Sparkles', 'اپلیکیشن سفر نوا',
            ['design.brief', 'design.palette', 'writing.outline']],
        ['پژوهش کاربر', 'مصاحبه و برنامهٔ پژوهش', 'UsersRound', 'تجربهٔ خرید آنلاین',
            ['research.interview', 'research.source', 'planning.week']],
        ['مقایسهٔ عددها', 'میانگین و درصد تغییر', 'ChartNoAxesColumn', '۸۰ ۱۲۰',
            ['analysis.stats', 'analysis.change']],
    ].filter(t => t[4].every(key => tools.has(key)));
    templates.push(['گردش کار من', 'با ابزارهای خودت شروع کن', 'Plus', '', []]);
    const icons = { design: 'WandSparkles', planning: 'CalendarDays', research: 'Search',
        analysis: 'ChartNoAxesColumn', writing: 'FileText' };
    const icon = name => `<svg class="line-icon" aria-hidden="true" viewBox="0 0 24 24">${paths[name]}</svg>`;
    const tile = (name, color) => `<i class="flow-tile ${color}">${icon(name)}</i>`;
    const launch = document.createElement('button');
    launch.id = 'open-flows';
    launch.setAttribute('aria-label', 'گردش کار');
    launch.innerHTML = icon('Workflow') + '<span>گردش کار</span>';
    launch.setAttribute('aria-haspopup', 'dialog');
    document.querySelector('#office-menu').prepend(launch);
    document.querySelector('#nova-help [data-next=tools]').insertAdjacentHTML('afterend',
        '<button data-next="open-flows">ساخت گردش کار</button>');
    const dialog = document.createElement('dialog');
    dialog.id = 'flows';
    dialog.setAttribute('aria-labelledby', 'flows-title');
    dialog.innerHTML = `
        <div class="flow-bar"><strong id="flows-title">${icon('Workflow')} گردش کار</strong>
            <button data-act="close" aria-label="بستن">${icon('X')}</button></div>
        <div class="flow-body"><aside></aside><section></section></div>`;
    document.body.append(dialog);
    const side = dialog.querySelector('aside');
    const pane = dialog.querySelector('section');
    const recent = [];
    const drafts = templates.map((t, index) => ({ index, brief: t[3], steps: [...t[4]], linked: [] }));
    let draft = drafts[0];
    let result = null;
    function sidebar() {
        const entries = [
            ...templates.map(([title, description, symbol], i) => ({
                title, description, symbol, value: 'template-' + i, active: !result && draft.index === i,
            })),
            ...recent.map((run, i) => ({
                title: run.brief, description: templates[run.index][0] + ' · ' + run.time,
                symbol: 'Clock', value: 'recent-' + i, active: result === run,
            })),
        ];
        side.innerHTML = `<select aria-label="قالب‌ها و اجراهای اخیر">${entries.map(item =>
            `<option value="${item.value}" ${item.active ? 'selected' : ''}>${item.symbol === 'Clock' ? 'اجرای اخیر · ' : ''}${escape(item.title)}</option>`).join('')}</select>
            <div><h3>${icon('Layers')} قالب‌ها</h3>
            ${entries.map((item, i) => `
                ${i === templates.length ? '<h3>' + icon('History') + ' اجراهای اخیر</h3>' : ''}
                <button data-act="${item.value}" aria-pressed="${item.active}">
                    ${tile(item.symbol, ['design', 'writing', 'analysis'][i] || '')}
                    <span><b>${escape(item.title)}</b><small>${item.description}</small></span>
                </button>`).join('')}
            <small>اجراها تا زمان بارگذاری دوبارهٔ صفحه اینجا می‌مانند.</small></div>`;
    }
    function control(action, label, symbol, disabled = false) {
        return `<button data-act="${action}" title="${label}" aria-label="${label}" ${disabled ? 'disabled' : ''}>${icon(symbol)}</button>`;
    }
    function render() {
        sidebar();
        const { index, brief, steps, linked } = result || draft;
        const [title, , symbol] = templates[index];
        const available = [...tools.values()].filter(t => !steps.includes(t.tool));
        pane.innerHTML = `
            <div class="flow-scroll">
            <h2>${tile(symbol, 'design')}${title}</h2>
            <p>${result ? 'خروجی ابزارها برای «' + escape(brief) + '»' : 'برای استفاده از خروجی مرحلهٔ قبل، دکمهٔ اتصال کنار ابزار را بزن.'}</p>
            ${result ? '' : `<label for="flow-brief">${steps.some(k => k.startsWith('analysis.')) ? 'عددها را با فاصله جدا کن' : 'موضوع یا متن پروژه'}</label>
                <input id="flow-brief" maxlength="1000" required placeholder="ورودی خودت را بنویس">`}
            <ol>${steps.map((key, i) => {
                const t = tools.get(key);
                return `<li><div class="flow-row">${tile(result ? 'Check' : icons[t.kind], t.kind)}
                    <span><b>${t.label}</b><small>${t.agent}${i && linked.includes(key) ? ' · از مرحلهٔ قبل' : ''}</small></span>
                    ${!result && i ? `<button class="flow-link" data-act="link-${i}" aria-pressed="${linked.includes(key)}"
                        title="استفاده از خروجی مرحلهٔ قبل" aria-label="استفاده از خروجی مرحلهٔ قبل">${icon('Workflow')}اتصال</button>` : ''}
                    ${result ? control('copy-' + i, 'کپی خروجی', 'Copy') :
                        control('up-' + i, 'انتقال به بالا', 'ChevronDown', !i) +
                        control('down-' + i, 'انتقال به پایین', 'ChevronDown', i === steps.length - 1) +
                        control('remove-' + i, 'حذف مرحله', 'X')}</div>
                    ${result ? `<div class="flow-output">${escape(result.outputs[i])}</div>` : ''}</li>`;
            }).join('')}</ol>
            ${result || !available.length ? '' : `<select id="flow-add" aria-label="افزودن مرحله">
                <option value="">＋ افزودن مرحله</option>${available.map(t =>
                    `<option value="${t.tool}">${t.agent} · ${t.label}</option>`).join('')}</select>`}
            </div>
            <div class="flow-actions">
            ${result ? `<button data-act="edit">${icon('Pencil')} ویرایش</button>
                <button class="primary" data-act="download">${icon('FileText')} دانلود خروجی</button>` :
                `<button data-act="office" ${steps.length ? '' : 'disabled'}>اجرا در دفتر</button><button class="primary" data-act="run" ${steps.length ? '' : 'disabled'}>${icon('Workflow')} اجرای گردش کار</button>`}
            </div>`;
        if (!result) pane.querySelector('input').value = brief;
        else {
            steps.forEach((key, i) => {
                if (key !== 'design.palette') return;
                const output = pane.querySelectorAll('.flow-output')[i];
                const strip = document.createElement('div');
                output.append(strip);
                for (const color of result.outputs[i].match(/hsl\([\d %]+\)/g)) {
                    const swatch = document.createElement('i');
                    swatch.style.background = color;
                    strip.append(swatch);
                }
            });
        }
    }
    function choose(action) {
        const [kind, id] = action.split('-');
        result = kind === 'recent' ? recent[id] : null;
        if (!result) draft = drafts[id];
        render();
    }
    side.onchange = e => choose(e.target.value);
    pane.oninput = e => {
        if (e.target.id === 'flow-brief') {
            draft.brief = e.target.value;
            e.target.setCustomValidity('');
        }
    };
    pane.onchange = e => {
        if (e.target.id !== 'flow-add' || !tools.has(e.target.value)) return;
        draft.steps.push(e.target.value);
        render();
        pane.querySelector('li:last-child').scrollIntoView({ block: 'nearest' });
        pane.querySelector('#flow-add, .primary').focus();
    };
    dialog.onclick = async e => {
        const button = e.target.closest('[data-act]');
        if (!button) return;
        const action = button.dataset.act;
        if (side.contains(button)) return choose(action);
        const [kind, id] = action.split('-');
        const i = Number(id);
        if (kind === 'close') return dialog.close();
        if (kind === 'office') {
            const nodes=draft.steps.map((tool,i)=>({id:i+1,tool,from:draft.linked.includes(tool)?i:0}));
            dialog.close();
            window.dispatchEvent(new CustomEvent('nova-plan',{detail:{brief:draft.brief,graph:{name:templates[draft.index][0],nodes:[{id:0},...nodes]}}}));
            return;
        }
        if (kind === 'run') {
            const input = pane.querySelector('input');
            const brief = draft.brief.trim();
            if (!brief) {
                input.setCustomValidity('اول ورودی را بنویس.');
                return input.reportValidity();
            }
            const steps = [...draft.steps];
            const linked = [...draft.linked];
            const outputs = [];
            for (const key of steps) {
                const source = outputs.length && linked.includes(key) ? outputs.at(-1) : brief;
                outputs.push(tools.get(key).compute('موضوع: ' + source));
            }
            result = { index: draft.index, steps, brief, linked, outputs,
                time: new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' }),
            };
            recent.unshift(result);
            recent.splice(8);
            nova.say('خروجی‌ها آماده‌ان!', 'done');
        } else if (kind === 'edit') {
            draft = drafts[result.index] = { index: result.index, steps: [...result.steps], linked: [...result.linked], brief: result.brief };
            result = null;
        } else if (kind === 'copy') {
            try {
                await navigator.clipboard.writeText(result.outputs[i]);
                button.innerHTML = icon('Check');
                button.title = 'کپی شد';
            } catch {
                const selection = window.getSelection();
                selection.selectAllChildren(button.closest('li').querySelector('.flow-output'));
                button.textContent = 'کپی دستی';
            }
            return;
        } else if (kind === 'download') {
            const text = result.steps.map((key, j) => tools.get(key).label + '\n' + result.outputs[j]).join('\n\n');
            const link = document.createElement('a');
            link.href = URL.createObjectURL(new Blob([result.brief, '\n\n', text], { type: 'text/plain;charset=utf-8' }));
            link.download = 'nova.txt';
            link.click();
            setTimeout(() => URL.revokeObjectURL(link.href), 1000);
            return;
        } else {
            const steps = draft.steps;
            const target = i + (kind === 'up' ? -1 : 1);
            if (kind === 'link') {
                draft.linked = draft.linked.includes(steps[i])
                    ? draft.linked.filter(key => key !== steps[i]) : [...draft.linked, steps[i]];
            } else if (kind === 'remove') steps.splice(i, 1);
            else [steps[i], steps[target]] = [steps[target], steps[i]];
            draft.linked = draft.linked.filter(key => steps.indexOf(key) > 0);
            const scroll = pane.firstElementChild.scrollTop;
            render();
            pane.firstElementChild.scrollTop = scroll;
            pane.querySelectorAll('li')[kind === 'remove' || kind === 'link' ? i : target]?.scrollIntoView({ block: 'nearest' });
            if (kind === 'link') pane.querySelector('[data-act="' + action + '"]').focus({ preventScroll:true });
            return;
        }
        render();
    };
    launch.onclick = () => {
        render();
        dialog.showModal();
    };
}
