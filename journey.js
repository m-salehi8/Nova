// The drawer and canvas exchange the same graph. Runtime data never enters saved diagrams.
function installJourney(agents, workspaceKey, builder, scene) {
    const $ = id => document.getElementById(id);
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const svg = name => '<svg class="line-icon" viewBox="0 0 24 24" aria-hidden="true">'+paths[name]+'</svg>';
    const fa = n => n.toLocaleString('fa-IR');
    const tools = new Map(agents.flatMap(a=>a.quickPrompts.map(t=>[t.tool,{...t,owner:a.title,id:a.id}])));
    const spec = n => n.bundle ? {label:n.bundle.name,owner:'ایجنت',id:'bundle'} :
        tools.get(n.tool) || {label:'ابزار غیرفعال',owner:'خارج از تیم',id:'missing'};
    const key = 'nova-journeys-v1-'+workspaceKey;
    const button = (act,text,icon,cls='') => `<button type="button" class="${cls}" data-j="${act}">${icon?svg(icon):''}${text}</button>`;
    const face = id => `<i aria-hidden="true" class="j-bot ${id}"><i></i><b></b></i>`;
    const presets = [
        ['معرفی محصول','اپلیکیشن سفر نوا',['research.source','writing.outline','design.palette']],
        ['برنامهٔ پژوهش','خرید آنلاین',['research.interview','research.source','planning.week']],
        ['گزارش رشد','۸۰ ۱۲۰',['analysis.stats','analysis.change','writing.outline']],
    ];
    function makePlan(name,brief,items,review=true,parallel=false) {
        const selected=items.filter(t=>tools.has(t));
        if(!selected.length) selected.push(tools.keys().next().value);
        const steps=selected.map((tool,i)=>({id:i+1,tool,from:parallel || tool.startsWith('analysis.') ? 0:i,
            review:review && i===Math.max(0,selected.length-2)}));
        return {brief,graph:{name,nodes:[{id:0},...steps]}};
    }
    const rules=[
        [/پژوه|تحقیق|منبع/,'research.source'],[/مصاحبه/,'research.interview'],[/مقاله|نویس|محتوا|نگارش/,'writing.outline'],
        [/واژه|شمارش/,'writing.count'],[/پالت|رنگ|طراح/,'design.palette'],[/بریف|هویت/,'design.brief'],
        [/برنامه|زمان‌بندی/,'planning.week'],[/فهرست|چک.?لیست/,'planning.list'],[/میانگین|تحلیل|آمار/,'analysis.stats'],[/درصد|رشد/,'analysis.change']
    ];
    function suggest(text) {
        const items=rules.map(([re,t])=>[text.search(re),t]).filter(([pos,t])=>pos>=0 && tools.has(t)).sort((a,b)=>a[0]-b[0]);
        if(!items.length) return false;
        const subject=text.split(/[:：]/).at(-1).trim() || text;
        draft=makePlan('پیشنهاد نوا',subject,items.map(x=>x[1]),/تایید|تأیید|بازبین/.test(text),/همزمان|هم‌زمان|موازی/.test(text));
        const approval=text.search(/تایید|تأیید|بازبین/);
        if(approval>=0){
            const before=items.filter(([pos])=>pos<approval).length;
            draft.graph.nodes.slice(1).forEach((n,i)=>n.review=i===Math.max(0,before-1));
        }
        prompt=text;
        return true;
    }
    let draft=makePlan(...presets[0]), prompt='', runs=[], current, timer, tab='build', volatile=false;
    try {
        const data=JSON.parse(sessionStorage.getItem(key));
        if(data?.draft?.graph && Array.isArray(data.runs)){
            draft=data.draft; runs=data.runs; current=runs[0];
            for(const run of runs) if(run.status==='running') run.status='paused';
        }
    } catch {volatile=true;}
    function save(){
        try { sessionStorage.setItem(key,JSON.stringify({draft,runs})); volatile=false; }
        catch {volatile=true;}
    }
    const launch=document.createElement('button');
    launch.id='journey-open';
    launch.innerHTML=svg('Workflow')+'<span>گردش کار</span><b hidden></b>';
    launch.setAttribute('aria-label','گردش کار و کارتابل');
    launch.setAttribute('aria-controls','journey');
    $('open-team').before(launch);
    const panel=document.createElement('aside');
    panel.id='journey';
    panel.hidden=true;
    panel.setAttribute('aria-label','گردش کار');
    panel.innerHTML=`<header><h2>گردش کار</h2><button id="journey-close" aria-label="بستن گردش کار">${svg('X')}</button></header>
        <nav>${button('build','ساخت')}${button('run','اجرا')}${button('inbox','کارتابل')}</nav>
        <div class="j-main"></div><div role="status"></div><footer></footer>`;
    const dock=document.createElement('div');
    dock.id='journey-dock';
    dock.innerHTML=button('close','دفتر','House')+button('chat','گفت‌وگو','Sparkles')+button('team','تیم من','UsersRound')+button('canvas','بوم','Layers')+button('inbox','کارتابل','Inbox')+button('build','گردش کار','Workflow');
    document.body.append(panel,dock);
    const main=panel.querySelector('.j-main'), foot=panel.querySelector('footer'), note=panel.querySelector('[role=status]');
    const states={running:'در حال اجرا',review:'منتظر تأیید',error:'نیاز به اصلاح',done:'تکمیل شد',paused:'متوقف',pending:'در صف',skip:'رد شد'};
    const active = ()=>runs.find(r=>r.status==='running');
    const needs = r=>r.steps.some(s=>['review','error'].includes(s.state));
    const strip=document.createElement('button');
    strip.id='run-strip';
    strip.type='button';
    strip.hidden=true;
    strip.setAttribute('aria-controls','journey');
    strip.innerHTML='<span aria-live="polite"></span><small></small>';
    $('request').prepend(strip);
    const visibleRun=()=>active() || runs.find(needs) || runs.find(r=>r.status==='paused');
    strip.onclick=()=>{const r=visibleRun();if(r)showRun(r);};
    function updateStrip(r){
        strip.hidden=!r;
        if(!r)return;
        const live=r.steps.filter(n=>n.state==='running');
        const names=nodes=>[...new Set(nodes.map(n=>spec(n).owner))].join('، ');
        const next=r.steps.filter(n=>n.state==='pending' && live.some(p=>p.id===n.from));
        const running=r.status==='running';
        strip.querySelector('span').textContent=(running?names(live):r.graph.name)+' · '+states[r.status];
        strip.querySelector('small').textContent=running && next.length && !live.some(n=>n.review)
            ? 'بعدی · '+names(next) : running && live.some(n=>n.review) ? 'بعدی · تأیید شما' : 'جزئیات اجرا';
    }
    function sync(links=[]){
        const busy=new Set(), waiting=new Set();
        for(const r of runs) for(const n of r.steps){
            if(n.state==='running' && r.status==='running'){
                if(n.bundle)n.bundle.nodes.slice(1).forEach(child=>busy.add(spec(child).id));
                else busy.add(spec(n).id);
            }
            if(n.state==='review') waiting.add(spec(n).id);
        }
        updateStrip(visibleRun());
        scene.activity(busy,waiting,links);
        const count=runs.filter(needs).length;
        launch.querySelector('b').hidden=!count;
        launch.querySelector('b').textContent=fa(count);
        launch.classList.toggle('working',!!active());
        panel.querySelector('[data-j=inbox]').textContent='کارتابل'+(count?' · '+fa(count):'');
        save();
    }
    function show(next){
        const opening=panel.hidden;
        panel.hidden=false;
        document.body.classList.add('following');
        launch.setAttribute('aria-expanded','true');
        if(opening) {scene.resize();$('journey-close').focus({preventScroll:true});}
        tab=next; render();main.scrollTop=0;
    }
    function close(){
        if(panel.hidden)return;
        panel.hidden=true;
        document.body.classList.remove('following');
        launch.setAttribute('aria-expanded','false');
        scene.resize();launch.focus({preventScroll:true});
    }
    launch.onclick=()=>{
        if(!panel.hidden)return close();
        if(active())return showRun(active());
        show(runs.some(needs)?'inbox':'build');
    };
    $('journey-close').onclick=close;
    document.addEventListener('keydown',e=>{
        if(e.key==='Escape' && !document.querySelector('dialog[open],:popover-open'))close();
    });
    document.querySelectorAll('.view-mode-btn').forEach(b=>b.addEventListener('click',close));
    window.addEventListener('nova-plan',e=>{draft=e.detail;prompt='';save();show('build');});
    function fromRequest(text){
        const found=suggest(text);
        if(!found)prompt=text;
        show('build');save();
        if(!found)message('مهارتی از تیم پیدا نشد. نمونهٔ قبلی را می‌بینی.');
    }
    window.addEventListener('nova-request',e=>fromRequest(e.detail));
    $('request').addEventListener('submit',e=>{
        const text=$('request-input').value.trim();
        if(!/گردش.?کار|فرایند|فرآیند|تیم بساز/.test(text))return;
        e.preventDefault();e.stopImmediatePropagation();
        fromRequest(text);
    },true);
    function ordered(nodes){
        const result=[], seen=new Set([0]);
        while(result.length<nodes.length-1){
            const ready=nodes.filter(n=>!seen.has(n.id) && seen.has(n.from));
            if(!ready.length) throw Error('اتصال مراحل را روی بوم بررسی کن.');
            for(const n of ready){result.push(n);seen.add(n.id);}
        }
        return result;
    }
    function start(test){
        if(!draft.brief.trim() || draft.graph.nodes.length<2) return message('موضوع و حداقل یک مرحله لازم است.');
        const live=active();
        if(live) {showRun(live);return message('ابتدا اجرای فعلی را متوقف کن.');}
        if(runs.length>=12) {
            const i=runs.findLastIndex(r=>r.status==='done');
            if(i<0)return message('برای شروع، یک اجرا را از کارتابل حذف کن.');
            runs.splice(i,1);
        }
        if(!draft.graph.name.trim())draft.graph.name='گردش کار من';
        const steps=ordered(draft.graph.nodes).map(n=>({...structuredClone(n),state:'pending'}));
        current={...structuredClone(draft),steps,test,time:Date.now()};
        runs.unshift(current);tab='run';main.scrollTop=0;advance(current);
    }
    function compute(n){
        if(n.bundle){
            return builder.evaluate(n.bundle,n.input).filter(row=>!n.bundle.nodes.some(child=>child.from===row.id)).map(row=>row.value).join('\n');
        }
        const tool=tools.get(n.tool);
        if(!tool)throw Error('این مهارت در تیم فعال نیست.');
        const problem=tool.validate(n.input);
        if(problem)throw Error(problem);
        return tool.compute('موضوع: '+n.input);
    }
    function finish(n,test){
        try{
            n.value=compute(n);
            if(n.value.length>50000)throw Error('ورودی را کوتاه‌تر کن.');
            n.state=n.review && !test?'review':'done';
        }catch(e){n.state='error';n.error=e.message;}
    }
    // Only one clock owns the room. Independent branches can progress during a review.
    function advance(r){
        clearTimeout(timer);
        const links=[];
        for(const n of r.steps){
            if(n.state!=='pending')continue;
            const parent=r.steps.find(p=>p.id===n.from);
            if(parent?.state==='skip'){n.state='skip';continue;}
            if(parent && parent.state!=='done')continue;
            n.input=parent?parent.value:r.brief;
            if(n.when && !n.input.includes(n.when)){n.state='skip';continue;}
            n.state='running';
            if(parent && !r.test)links.push([spec(parent).id,spec(n).id]);
            if(r.test)finish(n,true);
        }
        r.status=['running','error','review'].find(s=>r.steps.some(n=>n.state===s)) || 'done';
        if(r.status==='running') timer=setTimeout(()=>{
            for(const n of r.steps)if(n.state==='running')finish(n,false);
            advance(r);
        },2200);
        sync(links);
        if(tab!=='build' && !panel.hidden && (tab==='inbox'||current===r))render();
    }
    function message(text){note.textContent=text;}
    const row=(n,state,body,sub='')=>{
        const t=n.human?{owner:'تأیید من',label:'بازبینی خروجی '+spec(n).owner,id:'human'}:spec(n);
        return `<details class="j-step ${state}" data-id="${n.id}" data-human="${!!n.human}" ${state==='error'?'open':''}>
        <summary>${face(t.id)}<span><strong>${esc(t.owner)}</strong><small>${esc(t.label)}</small></span>
        ${state?`<em>${states[state]}</em>`:svg('ChevronDown')}</summary>${sub}
        <div class="j-detail">${body}</div></details>`;
    };
    const heading = title=>`<h3>${svg('Box')}${esc(title)}</h3>`;
    function build(){
        const {graph,brief}=draft;
        const list=ordered(graph.nodes);
        main.innerHTML=`<div class="j-ask"><textarea id="j-prompt" aria-label="درخواست ساخت" rows="2" maxlength="1000" placeholder="مثلاً تحقیق، مقاله، تأیید و طراحی برای: سفر نوا">${esc(prompt)}</textarea>
        ${button('suggest','پیشنهاد نوا','Sparkles')}</div>
        <div class="j-choices">${presets.map(([name,,items],i)=>items.some(t=>tools.has(t))?button('template-'+i,name):'').join('')}</div>
        <div class="j-title"><input id="j-name" aria-label="نام گردش کار" value="${esc(graph.name)}" maxlength="36">${button('canvas','بوم','Layers')}</div>
        <label>ورودی مشترک<input id="j-brief" dir="auto" maxlength="4000" value="${esc(brief)}" placeholder="موضوع یا عددها"></label>
        <div class="j-line">${list.map((n,i)=>{
            const prev=list.slice(0,i);
            const source=prev.find(p=>p.id===n.from);
            const info=[source?'از '+spec(source).owner:'ورودی مشترک',n.review?'تأیید من':'',n.when?'شرط‌دار':''].filter(Boolean).join(' · ');
            return row(n,'',`<label>دریافت ورودی از<select data-field="from"><option value="0">ورودی مشترک</option>
            ${prev.map(p=>`<option value="${p.id}" ${n.from===p.id?'selected':''}>${fa(p.id)} · ${esc(spec(p).label)}</option>`).join('')}</select></label>
            <label>فقط اگر ورودی شامل این عبارت بود<input data-field="when" value="${esc(n.when)}" maxlength="100" placeholder="خالی یعنی همیشه"></label>
            <label><input type="checkbox" data-field="review" ${n.review?'checked':''}> خروجی را قبل از ادامه تأیید کنم</label>
            ${button('remove','حذف مرحله','X')}`,`<small class="j-source">${esc(info)}</small>`);
        }).join('')}</div>
        <select id="j-add" aria-label="افزودن مرحله"><option value="">＋ افزودن مرحله</option>${[...tools].map(([key,t])=>`<option value="${key}">${esc(t.owner+' · '+t.label)}</option>`).join('')}</select>`;
        if(list.length)main.insertAdjacentHTML('beforeend',button('propose','ساخت تیم از این مراحل','UsersRound','j-propose'));
        foot.innerHTML=button('start','شروع اجرا','Send','go')+button('test','آزمایش','Target');
    }
    function execution(){
        if(!current){main.innerHTML=heading('هنوز اجرایی نداری')+'از یک پیشنهاد یا طرح روی بوم شروع کن.';foot.innerHTML=button('build','ساخت گردش کار','Plus','go');return;}
        const r=current;
        main.innerHTML=heading(r.graph.name)+`<p>${r.test?'آزمایش بدون توقف برای تأیید':'اجرای محلی'} · ${states[r.status]}</p>
        <div class="j-line">${r.steps.map(n=>{
            const state=n.state==='running' && r.status==='paused'?'paused':n.state;
            const source=r.steps.find(p=>p.id===n.from);
            let content=`<small>ورودی · ${source?esc(spec(source).owner):'مشترک'}</small><p dir="auto">${esc(n.input??'هنوز دریافت نشده')}</p>`;
            if(n.when)content+='<small>شرط ورودی · '+esc(n.when)+'</small>';
            if(state==='review')content='<details><summary>نمایش ورودی</summary>'+content+'</details>';
            if(state==='error')content+=`<p>${esc(n.error)}</p><textarea aria-label="اصلاح ورودی" rows="3">${esc(n.input)}</textarea>${button('retry','تلاش دوباره','RotateCcw')}`;
            else if(state==='review')content+=`<label>تأیید من · خروجی قابل ویرایش<textarea rows="4" maxlength="50000">${esc(n.value)}</textarea></label>${button('approve','تأیید و ادامه','Check','go')}${button('revise','بازگشت برای اصلاح','Pencil')}`;
            else if(state==='done')content+='<small>خروجی</small><p dir="auto">'+esc(n.value)+'</p>';
            else if(state==='skip')content+='<small>شرط این شاخه برقرار نبود.</small>';
            if(!n.review || r.test)return row(n,state,content);
            const ready=state==='review' || state==='done';
            const card=state==='review'?row(n,'done','<p dir="auto">'+esc(n.value)+'</p>'):row(n,state,content);
            return card+row({...n,human:true},ready?state:state==='skip'?'skip':'pending',
                state==='review'?content:state==='done'?'خروجی تأیید شد.':'بعد از آماده شدن خروجی، این مرحله فعال می‌شود.');
        }).join('')}</div>`;
        foot.innerHTML=(r.status==='running'?button('pause','توقف','Clock','go'):r.status==='paused'?button('resume','ادامهٔ اجرا','Send','go'):
            r.status==='done'?button('download','دریافت خروجی','FileText','go'):button('decision','بررسی مرحله','Target','go'))+button('edit','ویرایش طرح','Pencil');
    }
    function inbox(){
        main.innerHTML=heading('اجراهای من')+'<p>۱۲ اجرای اخیر همین زبانه · برای دیدن مراحل، اجرا را باز کن.</p>'+
        [...runs].sort((a,b)=>Number(needs(b))-Number(needs(a))).map(r=>`<div class="j-ticket">
        <button data-j="view-${runs.indexOf(r)}"><strong>${esc(r.graph.name)}</strong><small>${r.test?'آزمایش · ':''}${states[r.status]} · ${new Date(r.time).toLocaleTimeString('fa-IR')}</small></button>
        ${r.status==='running'?'':button('delete-'+runs.indexOf(r),'حذف')}</div>`).join('')+
        (!runs.length?'هنوز گردش کاری اجرا نکردی.':'');
        foot.innerHTML=button('build','گردش کار جدید','Plus','go')+button('team','کارهای تیم','UsersRound');
    }
    function render(){
        const expanded=[...main.querySelectorAll('.j-step[open]')].map(d=>d.dataset.id+d.dataset.human);
        const scroll=main.scrollTop;
        for(const b of document.querySelectorAll('#journey nav button,#journey-dock button'))b.setAttribute('aria-pressed',String(b.dataset.j===tab));
        message(volatile?'ذخیره ممکن نیست. اجراها فقط تا بستن صفحه می‌مانند.':'');
        ({build,run:execution,inbox})[tab]();
        if(main.dataset.tab===tab) {
            main.querySelectorAll('.j-step').forEach(el=>{if(expanded.includes(el.dataset.id+el.dataset.human))el.open=true;});
            main.scrollTop=scroll;
        }
        main.dataset.tab=tab;
    }
    function showRun(r){current=r;show('run');}
    const stepFor=(el,list)=>list.find(n=>n.id===Number(el.closest('details')?.dataset.id));
    main.oninput=({target:t})=>{
        if(t.id==='j-prompt')prompt=t.value;
        if(t.id==='j-name')draft.graph.name=t.value;
        if(t.id==='j-brief')draft.brief=t.value;
        if(t.dataset.field==='when')stepFor(t,draft.graph.nodes).when=t.value;
        if(tab==='run' && t.matches('textarea')){
            const n=stepFor(t,current.steps);
            n[n.state==='review'?'value':'input']=t.value;
        }
        save();
    };
    main.onchange=({target:t})=>{
        const nodes=draft.graph.nodes;
        if(t.id==='j-add' && tools.has(t.value)){
            nodes.push({id:Math.max(...nodes.map(n=>n.id))+1,from:nodes.at(-1).id,tool:t.value});
            render();main.scrollTop=main.scrollHeight;
        }else if(t.dataset.field){
            const n=stepFor(t,nodes);
            n[t.dataset.field]=t.type==='checkbox'?t.checked:t.tagName==='SELECT'?Number(t.value):t.value.trim();
            const p=nodes.find(p=>p.id===n.from);
            t.closest('details').querySelector('.j-source').textContent=[p.id?'از '+spec(p).owner:'ورودی مشترک',n.review?'تأیید من':'',n.when?'شرط‌دار':''].filter(Boolean).join(' · ');
        }
        save();
    };
    panel.onclick=dock.onclick=e=>{
        const b=e.target.closest('[data-j]');
        if(!b)return;
        const [action,i]=b.dataset.j.split('-');
        if(['build','run','inbox'].includes(action))return show(action);
        if(action==='close')return close();
        if(action==='team'||action==='chat')return $('open-'+action).click();
        if(action==='canvas'){
            const plan=tab==='run' && current ? current : draft;
            builder.edit(plan.graph,plan.brief);return;
        }
        if(action==='propose'){
            const skills=[...new Set(draft.graph.nodes.flatMap(n=>n.bundle?n.bundle.nodes.map(q=>q.tool):[n.tool]).filter(Boolean))];
            if(skills.some(t=>!tools.has(t)))return message('یکی از مهارت‌ها غیرفعال است.');
            const plan=structuredClone(draft);
            delete plan.graph.id;
            window.dispatchEvent(new CustomEvent('nova-team-proposal',{detail:{skills,name:('تیم '+draft.graph.name).slice(0,32),plan}}));
            return;
        }
        if(action==='suggest'){
            if(!suggest(prompt))return message('یک مهارت از تیم بنویس، مثلاً «مقاله، تأیید و پالت رنگ: سفر».');
            save();show('build');return message('با مهارت‌های فعال تیم چیده شد. برای تنظیم هر مرحله روی آن بزن.');
        }
        if(action==='template'){prompt='';draft=makePlan(...presets[i],true,i==='2');save();return show('build');}
        if(action==='remove'){
            const n=stepFor(b,draft.graph.nodes);
            draft.graph.nodes=draft.graph.nodes.filter(p=>p!==n);
            draft.graph.nodes.forEach(p=>{if(p.from===n.id)p.from=n.from;});save();return render();
        }
        if(action==='start'||action==='test')return start(action==='test');
        if(action==='view')return showRun(runs[i]);
        if(action==='delete' && confirm('این اجرا و نتایجش حذف شود؟')){
            if(runs[i]===current)current=runs.find(r=>r!==current);
            runs.splice(i,1);sync();return render();
        }
        const r=current;
        if(!r)return;
        if(action==='pause'){clearTimeout(timer);r.status='paused';sync();return render();}
        if(action==='edit'){draft=structuredClone({brief:r.brief,graph:r.graph});prompt='';save();return show('build');}
        if(action==='decision'){
            const el=main.querySelector('.review,.error');el.open=true;el.scrollIntoView({block:'center'});el.querySelector('textarea')?.focus({preventScroll:true});return;
        }
        if(action==='download'){
            const a=document.createElement('a');
            a.href=URL.createObjectURL(new Blob([r.steps.map(n=>spec(n).label+'\n'+(n.value??states[n.state])).join('\n\n')],{type:'text/plain;charset=utf-8'}));
            a.download=r.graph.name+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);return;
        }
        if(!['resume','approve','retry','revise'].includes(action))return;
        if(active() && active()!==r)return message('ابتدا اجرای دیگر را از کارتابل متوقف کن.');
        const n=stepFor(b,r.steps);
        if(action==='revise'){n.state='error';if(r.status==='review')r.status='error';n.error='ورودی را تغییر بده و مرحله را دوباره اجرا کن.';sync();render();return;}
        if(action==='approve'){
            if(!n.value.trim())return message('خروجی خالی است.');
            n.state='done';
        }
        if(action==='retry'){
            if(n.when && !n.input.includes(n.when)){delete n.value;n.state='skip';}
            else finish(n,r.test);
        }
        if(r.status==='paused' && action!=='resume'){sync();render();return;}
        advance(r);
    };
    sync();
    try {
        const requested=sessionStorage.getItem('nova-open-plan');
        if(requested && workspaceKey==='nova-'+requested){
            sessionStorage.removeItem('nova-open-plan');
            show('build');
        }
    } catch { /* Session storage is optional. */ }
}
