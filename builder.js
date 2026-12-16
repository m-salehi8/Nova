// One input per step. All positions are in world coordinates, independent of zoom.
function installBuilder(agents, workspaceKey, escape) {
    const icon = name => `<svg class="line-icon" aria-hidden="true" viewBox="0 0 24 24">${paths[name]}</svg>`;
    const glyph = {design:'WandSparkles',research:'Search',writing:'FileText',planning:'CalendarDays',analysis:'ChartNoAxesColumn',agent:'UsersRound',start:'Send'};
    const tools = new Map(agents.flatMap(a => a.quickPrompts.map(q => [q.tool,{...q,kind:a.id,owner:a.title}])));
    const key = 'nova-graphs-v1-'+workspaceKey;
    const launch = document.getElementById('open-flows');
    const linear = launch.onclick;
    launch.innerHTML = icon('Workflow')+'ساخت گردش کار و ایجنت';
    const dialog = document.createElement('dialog');
    dialog.id = 'graph-editor';
    dialog.setAttribute('aria-label','سازندهٔ گردش کار و ایجنت');
    dialog.innerHTML = `
      <header><strong>${icon('Workflow')} کارگاه نوا</strong>
        <select id="projects" aria-label="باز کردن یا ساخت طرح"></select>
        <input id="graph-name" maxlength="36" aria-label="نام طرح" placeholder="نام طرح">
        <button id="save-graph">${icon('Check')} ذخیره</button>
        <button id="run-graph" class="primary">${icon('Send')} اجرا</button>
        <button id="exit-graph" aria-label="بستن">${icon('X')}</button></header>
      <div class="studio-body">
        <aside><div class="tabs"><button data-tab="tools">ابزارها</button><button data-tab="agents">ایجنت‌ها</button></div>
        <input type="search" id="search-tool" placeholder="جست‌وجو در ابزارها" aria-label="جست‌وجو در کتابخانه">
        <div id="library"></div>
        <button id="new-agent">${icon('Plus')} ایجنت جدید</button>
        <button id="live-editor">${icon('Workflow')} اجرا در دفتر</button>
        <button id="linear-editor">${icon('Layers')} گردش کار فهرستی</button></aside>
        <section><div id="stage"><div id="world"><svg id="wires"></svg><div id="blocks"></div></div></div>
        <div id="graph-controls"><button id="show-library">${icon('Plus')} افزودن</button>
        <button id="zoom-more" aria-label="بزرگ‌نمایی">＋</button><button id="fit-graph" title="نمای کامل"></button>
        <button id="zoom-less" aria-label="کوچک‌نمایی">−</button>
        <button id="arrange" title="چیدمان خودکار">${icon('Grid')}</button>
        <button id="undo" title="واگرد">${icon('RotateCcw')}</button></div>
        <div id="graph-info" role="status"></div>
        <div id="outputs" hidden></div>
        <footer><label for="graph-text">ورودی</label><textarea id="graph-text" rows="1" maxlength="4000" placeholder="موضوع، متن یا عددها را بنویس…"></textarea></footer>
        </section></div>`;
    document.body.append(dialog);
    const get = id => dialog.querySelector('#'+id);
    const stage = get('stage'), world = get('world'), blocks = get('blocks'), wires = get('wires');
    const projects = get('projects'), name = get('graph-name'), brief = get('graph-text');
    const info = text => get('graph-info').textContent = text;
    const fa = n => n.toLocaleString('fa-IR');
    const badge = kind => `<i class="badge ${kind}">${icon(glyph[kind])}</i>`;
    let saved = [], raw = null;
    try {
        raw = localStorage.getItem(key);
        const parsed = JSON.parse(raw || '[]');
        if (Array.isArray(parsed)) saved = parsed;
    } catch { raw = undefined; }
    const blank = agent => ({agent,name:agent?'ایجنت من':'گردش کار من',nodes:[{id:0,x:0,y:0}]});
    const sample = blank(false);
    sample.name = 'معرفی محصول';
    for (const tool of ['design.brief','design.palette','writing.outline','writing.count']) {
        if (tools.has(tool)) sample.nodes.push({id:sample.nodes.length,tool,from:tool==='writing.count' ? sample.nodes.find(n=>n.tool==='writing.outline')?.id || 0 : 0});
    }
    if (sample.nodes.length===1) sample.nodes.push({id:1,tool:tools.keys().next().value,from:0});
    let graph, tab='tools', scale=1, tx=0, ty=0, drag, source=null;
    const drafts = new Map(), history = [];
    const node = id => graph.nodes.find(n=>n.id===id);
    const spec = n => !n.id ? {kind:'start',label:'ورودی مشترک',owner:'شروع'} :
        n.bundle ? {kind:'agent',label:n.bundle.name,owner:fa(n.bundle.nodes.length-1)+' ابزار'} :
        tools.get(n.tool) || {kind:'agent',label:'ابزار غیرفعال',owner:'خارج از تیم'};
    function menu(selected) {
        projects.replaceChildren(new Option('نمونهٔ آماده','sample'),new Option('＋ گردش کار جدید','flow'),new Option('＋ ایجنت جدید','agent'));
        for (const item of saved) projects.add(new Option((item.agent?'ایجنت · ':'گردش · ')+item.name,item.id));
        if(graph.id) projects.add(new Option('حذف طرح فعلی…','delete'));
        projects.value = selected;
    }
    function load(id) {
        if (graph) drafts.set(graph.id || graph.slot,{graph,brief:brief.value});
        const draft = drafts.get(id);
        graph = draft?.graph || structuredClone(saved.find(g=>g.id===id) || (id==='sample'?sample:blank(id==='agent')));
        graph.slot = id;
        name.value = graph.name;
        brief.value = draft?.brief ?? (id==='sample'?'اپلیکیشن سفر نوا':'');
        name.placeholder = graph.agent?'نام ایجنت':'نام گردش کار';
        dialog.querySelector('header strong').innerHTML = icon(graph.agent?'UsersRound':'Workflow')+(graph.agent?'ساخت ایجنت':'گردش کار');
        history.length=0;
        source=null;
        menu(id);
        get('search-tool').value='';
        library('tools');
        dialog.classList.remove('browse');
        if (graph.nodes.some(n=>n.x===undefined)) arrange();
        redraw();
        fit();
        info(graph.agent?'ابزارهای ایجنت را بچین و ذخیره کن.':'از نقطهٔ سمت چپ به ورودی سمت راست بکش.');
    }
    function library(next=tab) {
        if (graph.agent) next='tools';
        if (tab!==next) get('search-tool').value='';
        tab=next;
        dialog.querySelectorAll('[data-tab]').forEach(b=>{
            b.disabled=graph.agent && b.dataset.tab==='agents';
            b.setAttribute('aria-pressed',b.dataset.tab===tab);
        });
        const search=get('search-tool');
        search.placeholder=tab==='tools'?'جست‌وجو در ابزارها':'جست‌وجو در ایجنت‌ها';
        const items=tab==='tools'?[...tools.values()]:saved.filter(g=>g.agent).map(g=>({label:g.name,kind:'agent',owner:fa(g.nodes.length-1)+' ابزار',tool:g.id}));
        get('library').innerHTML=items.filter(t=>normalize(t.label+t.owner).includes(normalize(search.value))).map(t=>
            `<button data-item="${t.tool}">${badge(t.kind)}<span>${escape(t.label)}<small>${escape(t.owner)}</small></span>${icon('Plus')}</button>`
        ).join('') || '<p>موردی پیدا نشد.</p>';
    }
    function checkpoint() {
        history.push(structuredClone(graph.nodes));
        if(history.length>40) history.shift();
        get('undo').disabled=false;
    }
    function arrange() {
        if(stage.clientWidth<520) {
            graph.nodes.forEach((n,i)=>{n.x=0;n.y=i*124;});
            return;
        }
        const columns=[];
        for(const n of graph.nodes) {
            let depth=0;
            for(let p=node(n.from);p;p=node(p.from)) depth++;
            (columns[depth] ||= []).push(n);
        }
        columns.forEach((list,i)=>list.forEach((n,j)=>{
            n.x=-i*292;
            n.y=(j-(list.length-1)/2)*138;
        }));
    }
    function transform() {
        world.style.transform=`translate(${tx}px,${ty}px) scale(${scale})`;
        get('fit-graph').textContent=fa(Math.round(scale*100))+'٪';
        stage.style.backgroundPosition=tx+'px '+ty+'px';
    }
    function fit() {
        const xs=graph.nodes.map(n=>n.x), ys=graph.nodes.map(n=>n.y);
        const w=Math.max(...xs)-Math.min(...xs)+204,h=Math.max(...ys)-Math.min(...ys)+88;
        scale=Math.max(.38,Math.min(1.1,(stage.clientWidth-76)/w,(stage.clientHeight-120)/h));
        tx=(stage.clientWidth-w*scale)/2-Math.min(...xs)*scale;
        ty=(stage.clientHeight-h*scale)/2-Math.min(...ys)*scale;
        transform();
    }
    function zoom(f,x=stage.clientWidth/2,y=stage.clientHeight/2) {
        const z=Math.min(2,Math.max(.25,scale*f));
        tx=x-(x-tx)*z/scale; ty=y-(y-ty)*z/scale; scale=z; transform();
    }
    function point(e) {
        const rect=stage.getBoundingClientRect();
        return {x:(e.clientX-rect.left-tx)/scale,y:(e.clientY-rect.top-ty)/scale};
    }
    function curve(a,x,y) {
        if(Math.abs(a.x+204-x)<12 && Math.abs(y-a.y-44)>90){
            const gap=y>a.y ? 106 : -18;
            const lane=18+Math.min(48,Math.round(Math.abs(y-a.y-44)/124)*9);
            return `M${a.x} ${a.y+44} h-22 q-10 0 -10 ${Math.sign(gap)*10} V${a.y+gap} H${x+lane} V${y} H${x}`;
        }
        const bend=Math.max(42,Math.abs(a.x-x)*.45);
        return `M${a.x} ${a.y+44} C${a.x-bend} ${a.y+44} ${x+bend} ${y} ${x} ${y}`;
    }
    function edges(cursor) {
        wires.innerHTML=graph.nodes.filter(n=>node(n.from)).map(n=>
            `<path d="${curve(node(n.from),n.x+204,n.y+44)}"/>`).join('')+
            (cursor && source!==null?`<path stroke-dasharray="5 4" d="${curve(node(source),cursor.x,cursor.y)}"/>`:'');
    }
    function redraw() {
        get('outputs').hidden=true;
        get('undo').disabled=!history.length;
        blocks.innerHTML=graph.nodes.map(n=>{
            const t=spec(n);
            return `<div class="block ${source===n.id?'selected':''}" data-node="${n.id}" style="left:${n.x}px;top:${n.y}px">
                ${badge(t.kind)}<span><small>${escape(t.owner)}${n.review?' · تأیید':''}${n.when?' · شرط':''}</small>${escape(t.label)}</span>
                ${n.id?`<button data-remove aria-label="حذف ${t.kind==='agent'?'ایجنت':'مرحله'}">${icon('X')}</button>
                <button class="port in" title="ورودی" aria-label="ورودی ${n.id}"></button>`:''}
                <button class="port out" title="اتصال خروجی" aria-label="خروجی ${n.id}"></button></div>`;
        }).join('');
        edges();
    }
    function add(item,pos) {
        const bundle=saved.find(g=>g.id===item && g.agent);
        if(!tools.has(item) && (!bundle || graph.agent)) return;
        checkpoint();
        const id=Math.max(...graph.nodes.map(n=>n.id))+1;
        graph.nodes.push({id,from:source??0,...(bundle?{bundle:structuredClone(bundle)}:{tool:item}),...pos});
        source=null;
        dialog.classList.remove('browse');
        if(!pos){arrange();fit();}
        redraw();
        info('مرحله اضافه شد. برای تغییر ورودی، اتصال تازه‌ای بکش.');
    }
    function connect(id) {
        if(!id || source===null) return;
        for(let p=node(source);p;p=node(p.from)) {
            if(p.id===id) {info('این اتصال حلقه می‌سازد. مقصد دیگری انتخاب کن.');return;}
        }
        checkpoint();
        node(id).from=source;
        source=null;
        redraw();
        info('اتصال برقرار شد.');
    }
    dialog.onpointerdown=e=>{
        if(e.button!==0 || drag) return;
        const item=e.target.closest('[data-item]'), block=e.target.closest('[data-node]');
        if(!item && !stage.contains(e.target)) return;
        if(e.target.closest('[data-remove],.in')) return;
        const n=block && node(+block.dataset.node);
        const type=item?'add':e.target.closest('.out')?'link':block?'move':'pan';
        drag={type,item,n,block,x:e.clientX,y:e.clientY,tx,ty,left:n?.x,top:n?.y,id:e.pointerId};
        if(type==='link') source=n.id;
        e.target.setPointerCapture(e.pointerId);
    };
    dialog.onpointermove=e=>{
        if(!drag || e.pointerId!==drag.id) return;
        const d=drag,dx=e.clientX-d.x,dy=e.clientY-d.y;
        if(!d.moved && Math.hypot(dx,dy)<5) return;
        if(!d.moved && d.type==='move') checkpoint();
        d.moved=true;
        if(d.type==='pan'){tx=d.tx+dx;ty=d.ty+dy;transform();}
        if(d.type==='move'){
            d.n.x=d.left+dx/scale;d.n.y=d.top+dy/scale;
            d.block.style.left=d.n.x+'px';d.block.style.top=d.n.y+'px';edges();
        }
        if(d.type==='link') edges(point(e));
        if(d.type==='add'){
            if(!d.ghost){
                d.ghost=document.createElement('div');d.ghost.className='ghost';
                d.ghost.textContent=d.item.querySelector('span').firstChild.textContent;
                dialog.append(d.ghost);
            }
            d.ghost.style.left=e.clientX+10+'px';d.ghost.style.top=e.clientY+10+'px';
        }
    };
    dialog.onpointerup=e=>{
        if(!drag || drag.id!==e.pointerId) return;
        const d=drag;drag=null;d.ghost?.remove();
        const hit=document.elementFromPoint(e.clientX,e.clientY);
        const target=hit?.closest('[data-node]');
        if(d.type==='add' && d.moved && stage.contains(hit)){
            const p=point(e);add(d.item.dataset.item,{x:p.x-102,y:p.y-44});
        }
        if(d.type==='link' && d.moved){
            if(target) connect(+target.dataset.node);
            redraw();
        }
        if(d.type==='pan' && !d.moved){source=null;redraw();info('برای اتصال، خروجی و سپس مقصد را انتخاب کن.');}
        if(d.moved) {
            const suppress=ev=>ev.stopImmediatePropagation();
            dialog.addEventListener('click',suppress,{once:true,capture:true});
            setTimeout(()=>dialog.removeEventListener('click',suppress,true),0);
        }
    };
    dialog.onpointercancel=()=>{drag?.ghost?.remove();drag=null;source=null;redraw();};
    blocks.onclick=e=>{
        const block=e.target.closest('[data-node]');
        if(!block) return;
        const id=+block.dataset.node;
        if(e.target.closest('[data-remove]')){
            checkpoint();
            graph.nodes=graph.nodes.filter(n=>n.id!==id);
            for(const n of graph.nodes) if(n.from===id) n.from=0;
            source=null;redraw();info('مرحله حذف شد. شاخه‌های آن به ورودی مشترک وصل شدند.');
        } else if(e.target.closest('.out')){
            source=id;redraw();info('روی مرحلهٔ مقصد بزن یا یک ابزار اضافه کن.');
        } else if(source!==null) connect(id);
        else if(!id) brief.focus();
        else info('ورودی از «'+spec(node(node(id).from)).label+'» است. برای تغییر، ابتدا خروجی مبدأ را بزن.');
    };
    stage.onwheel=e=>{
        e.preventDefault();
        const r=stage.getBoundingClientRect();
        zoom(e.deltaY>0?.9:1.1,e.clientX-r.left,e.clientY-r.top);
    };
    function evaluate(g,text) {
        const values=new Map([[0,text]]);
        function output(n) {
            if(values.has(n.id)) return values.get(n.id);
            const input=output(g.nodes.find(p=>p.id===n.from));
            let value;
            if(n.bundle) {
                const inner=evaluate(n.bundle,input);
                value=inner.filter(row=>!n.bundle.nodes.some(child=>child.from===row.id)).map(row=>row.value).join('\n');
            } else {
                const t=tools.get(n.tool);
                if(!t) throw Error('این ابزار در تیم فعلی فعال نیست.');
                const problem=t.validate(input);
                if(problem) throw Error(t.label+' · '+problem);
                value=t.compute('موضوع: '+input);
            }
            if(value.length>50000) throw Error('خروجی خیلی بلند است. ورودی را کوتاه کن.');
            values.set(n.id,value);
            return value;
        }
        return g.nodes.slice(1).map(n=>({id:n.id,label:spec(n).label,value:output(n)}));
    }
    get('run-graph').onclick=()=>{
        if(graph.nodes.length<2) return info('اول یک ابزار اضافه کن.');
        if(!brief.value.trim()){brief.focus();return info('ورودی را بنویس.');}
        try {
            const rows=evaluate(graph,brief.value.trim());
            const out=get('outputs');
            out.innerHTML=`<header><strong>نتیجهٔ اجرا</strong><button aria-label="بستن نتایج">${icon('X')}</button></header>`+
                rows.map(r=>`<article><b>${escape(r.label)}</b><p dir="auto">${escape(r.value)}</p></article>`).join('');
            out.querySelector('button').onclick=()=>out.hidden=true;
            out.hidden=false;out.scrollTop=0;info(fa(rows.length)+' مرحله اجرا شد.');
        } catch(err){info(err.message);}
    };
    get('save-graph').onclick=()=>{
        const title=name.value.trim();
        if(!title || graph.nodes.length<2) return info('نام و حداقل یک ابزار لازم است.');
        if(saved.some(g=>g.id!==graph.id && g.name===title)) return info('این نام قبلاً استفاده شده است.');
        try {
            if(localStorage.getItem(key)!==raw) return info('فهرست تغییر کرده است. صفحه را تازه کن.');
            const value={name:title,id:graph.id || String(Date.now()),agent:graph.agent,nodes:structuredClone(graph.nodes)};
            const list=[value,...saved.filter(g=>g.id!==value.id)], json=JSON.stringify(list);
            localStorage.setItem(key,json);
            raw=json;saved=list;drafts.delete(graph.slot);
            graph.id=value.id;graph.slot=value.id;graph.name=title;
            menu(value.id);info(graph.agent?'ذخیره شد. در گردش کار، بخش ایجنت‌ها را باز کن.':'گردش کار در این مرورگر ذخیره شد.');
        } catch {info('فضای ذخیره‌سازی مرورگر در دسترس نیست.');}
    };
    get('undo').onclick=()=>{graph.nodes=history.pop();source=null;redraw();fit();info('تغییر قبلی برگشت.');};
    get('arrange').onclick=()=>{checkpoint();arrange();redraw();fit();};
    get('fit-graph').onclick=fit;
    get('zoom-more').onclick=()=>zoom(1.2);
    get('zoom-less').onclick=()=>zoom(1/1.2);
    get('search-tool').oninput=()=>library();
    get('library').onclick=e=>{const b=e.target.closest('[data-item]');if(b) add(b.dataset.item);};
    dialog.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>library(b.dataset.tab));
    get('show-library').onclick=()=>dialog.classList.toggle('browse');
    get('new-agent').onclick=()=>load('agent');
    get('exit-graph').onclick=()=>dialog.close();
    get('linear-editor').onclick=()=>{dialog.close();linear();};
    projects.onchange=()=>{
        if(projects.value!=='delete') return load(projects.value);
        projects.value=graph.id;
        if(!confirm('«'+graph.name+'» از طرح‌های ذخیره‌شده حذف شود؟')) return;
        try {
            if(localStorage.getItem(key)!==raw) return info('فهرست تغییر کرده است. صفحه را تازه کن.');
            const list=saved.filter(g=>g.id!==graph.id);
            const json=JSON.stringify(list);
            localStorage.setItem(key,json);
            raw=json;
            saved=list;
            drafts.delete(graph.id);
            graph=null;
            load('sample');
        } catch { info('حذف طرح ممکن نشد.'); }
    };
    name.oninput=()=>graph.name=name.value;
    brief.oninput=()=>get('outputs').hidden=true;
    new ResizeObserver(()=>{if(dialog.open && graph)fit();}).observe(stage);
    launch.onclick=()=>{
        dialog.classList.remove('browse');
        dialog.showModal();
        if(!graph)load('sample');else fit();
    };
    const palette=document.getElementById('palette-dialog');
    palette.classList.add('tool-browser');
    const shortcut=document.createElement('button');
    shortcut.id='build-from-tools';
    shortcut.innerHTML=icon('Workflow')+' ساخت گردش کار و ایجنت';
    shortcut.onclick=()=>{palette.close();launch.click();};
    palette.querySelector('.sheet').append(shortcut);
    const quick=shortcut.cloneNode(true);
    quick.id='quick-builder';
    quick.title='ساخت گردش کار و ایجنت';
    quick.setAttribute('aria-label',quick.title);
    quick.innerHTML=icon('Workflow');
    quick.onclick=launch.onclick;
    get('live-editor').onclick=()=>{
        if(graph.nodes.length<2) return info('یک ابزار اضافه کن.');
        dialog.close();
        window.dispatchEvent(new CustomEvent('nova-plan',{detail:{graph:structuredClone(graph),brief:brief.value}}));
    };
    get('run-graph').addEventListener('click',e=>{
        if(graph.nodes.some(n=>n.review || n.when)){
            e.stopImmediatePropagation();
            get('live-editor').click();
        }
    },true);
    document.getElementById('more').before(quick);
    return {
        evaluate,
        edit(value,text) {
            dialog.showModal();
            const id=value.id && saved.some(g=>g.id===value.id) ? value.id : 'flow';
            if(graph && (graph.id || graph.slot)===id) graph=null;
            drafts.set(id,{graph:structuredClone({...value,slot:id}),brief:text});
            load(id);
            arrange();redraw();fit();
            info('برای ادامه، «اجرا در دفتر» را بزن.');
        }
    };
}
