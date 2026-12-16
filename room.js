// The office uses Y as up. The open corner faces the default camera (+X, +Z).
function createOffice(scene, targets, redraw) {
    const { THREE, RoundedBoxGeometry } = OfficeScene;
    const wood = 0xbfcad6,
        birch = 0xf4f7fb,
        ivory = 0xe2e8ec,
        graphite = 0xb4c3d1;
    const white = 0xfcfdff,
        dark = 0x081124;
    const materials = new Map(),
        geometry = new Map();
    function group(parent, x = 0, y = 0, z = 0, angle = 0) {
        const g = new THREE.Group();
        g.position.set(x, y, z);
        g.rotation.y = angle;
        parent.add(g);
        return g;
    }
    function mesh(parent, geo, color, x, y, z) {
        if (!materials.has(color))
            materials.set(
                color,
                color.isMaterial ? color : new THREE.MeshStandardMaterial({ color, roughness: 0.78 }),
            );
        const m = new THREE.Mesh(geo, materials.get(color));
        m.position.set(x, y, z);
        m.castShadow = m.receiveShadow = true;
        parent.add(m);
        return m;
    }
    const cube = new THREE.BoxGeometry(),
        sphere = new THREE.SphereGeometry(1, 16, 12);
    function box(parent, color, x, y, z, w, h, d, r = 0) {
        if (!r) {
            const m = mesh(parent, cube, color, x, y, z);
            m.scale.set(w, h, d);
            return m;
        }
        const k = [w, h, d, r].join();
        if (!geometry.has(k)) geometry.set(k, new RoundedBoxGeometry(w, h, d, 2, r));
        return mesh(parent, geometry.get(k), color, x, y, z);
    }
    function ball(parent, color, x, y, z, w, h = w, d = w) {
        const m = mesh(parent, sphere, color, x, y, z);
        m.scale.set(w, h, d);
        return m;
    }
    function cyl(parent, color, x, y, z, r, h, base = r) {
        const k = 'tube' + base / r;
        if (!geometry.has(k)) geometry.set(k, new THREE.CylinderGeometry(1, base / r, 1, 24));
        const m = mesh(parent, geometry.get(k), color, x, y, z);
        m.scale.set(r, h, r);
        return m;
    }
    function paint(w, h, draw) {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        draw(c.getContext('2d'));
        const map = new THREE.CanvasTexture(c);
        map.colorSpace = THREE.SRGBColorSpace;
        map.anisotropy = 4;
        return map;
    }
    const shade = new THREE.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        map: paint(128, 128, (c) => {
            const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
            g.addColorStop(0, '#293b5088');
            g.addColorStop(0.6, '#31425844');
            g.addColorStop(1, '#42586800');
            c.fillStyle = g;
            c.fillRect(0, 0, 128, 128);
        }),
    });
    const plane = new THREE.PlaneGeometry();
    function shadow(parent, x, y, z, w, d) {
        const m = mesh(parent, plane, shade, x, y + 0.008, z);
        m.rotation.x = -Math.PI / 2;
        m.scale.set(w, d, 1);
        m.castShadow = m.receiveShadow = false;
    }
    function plant(parent, x, y, z, size = 1) {
        const g = group(parent, x, y, z);
        g.scale.setScalar(size);
        shadow(g, 0, 0, 0, 1.2, 1.2);
        cyl(g, ivory, 0, 0.275, 0, 0.37, 0.55, 0.285);
        cyl(g, 0x684131, 0, 0.555, 0, 0.315, 0.018);
        for (let i = 0; i < 15; i++) {
            const stem = group(g, 0, 0.5, 0, i * 2.4);
            const height = 0.95 - (i % 5) * 0.12;
            const leaf = ball(
                stem,
                [0x397b52, 0x8bbd43, 0x559740, 0x326448][i % 4],
                0,
                height * 0.8,
                0.15 + (i % 5) * 0.06,
                0.147,
                height * 0.82,
                0.071,
            );
            leaf.rotation.x = 0.26 + (i % 5) * 0.205;
            leaf.rotation.y = i * 0.54;
        }
    }
    function mug(parent, x, y, z, color) {
        cyl(parent, color, x, y + 0.105, z, 0.105, 0.21, 0.095);
        cyl(parent, 0x573735, x, y + 0.212, z, 0.08, 0.008);
        mesh(parent, new THREE.TorusGeometry(0.057, 0.017, 8, 16), color, x + 0.106, y + 0.114, z);
    }
    const cyan = new THREE.MeshBasicMaterial({color:0x33fff5});
    const orange = new THREE.MeshBasicMaterial({color:0xff8c21});
    const silver = new THREE.MeshStandardMaterial({color:0xb3c1ce,metalness:.25,roughness:.34});
    function panel(parent, map, x,y,z,w,h) {
        const m = mesh(parent,plane,new THREE.MeshBasicMaterial({map}),x,y,z);
        m.scale.set(w,h,1);
        m.castShadow=false;
        return m;
    }
    // Bake the soft window reflections and the projector's light into the tiles.
    const floorTexture = paint(1536,1536,c=>{
        const gradient=c.createLinearGradient(0,0,1536,1536);
        ['#96aabf','#e8f4ff','#b6c7d8','#edf4fa','#abbaca'].forEach((color,i)=>gradient.addColorStop(i/4,color));
        c.fillStyle=gradient;
        c.fillRect(0,0,1536,1536);
        for(let i=0;i<1536;i+=96){
            c.fillStyle='#627c9859';
            c.fillRect(0,i,1536,2);
            c.fillRect(i,0,2,1536);
            c.fillStyle='#ffffff9c';
            c.fillRect(0,i+2,1536,2);
            c.fillRect(i+2,0,2,1536);
        }
        const glow=c.createRadialGradient(1140,1140,0,1140,1140,330);
        glow.addColorStop(0,'#00fefc');
        glow.addColorStop(.5,'#12ece89a');
        glow.addColorStop(1,'#12ece800');
        c.fillStyle=glow;
        c.fillRect(0,0,1536,1536);
    });
    box(scene,silver,0,-.22,0,13.35,.42,13.35,.09);
    box(scene,orange,0,-.11,0,13.37,.035,13.37,.017);
    const floor=mesh(scene,plane,new THREE.MeshStandardMaterial({map:floorTexture,roughness:.43}),0,0,0);
    floor.scale.set(13.25,13.25,1);
    floor.rotation.x=-Math.PI/2;
    floor.castShadow=false;

    const skyline=new THREE.TextureLoader().load(officeSky,redraw);
    skyline.colorSpace=THREE.SRGBColorSpace;
    function wall(angle) {
        const g=group(scene,0,0,0,angle);
        if(angle) g.scale.x=-1;
        const windowPane=panel(g,skyline,1.32,2.49,-6.52,10.18,4.16);
        // Show different sections of the panorama on each side.
        const uv=windowPane.geometry.clone();
        windowPane.geometry=uv;
        const coords=uv.attributes.uv;
        for(let i=0;i<coords.count;i++)coords.setX(i,angle ? .71*(1-coords.getX(i)) : .29+.71*coords.getX(i));
        box(g,ivory,-5.18,2.37,-6.52,2.98,4.74,.26);
        box(g,ivory,1.33,.21,-6.52,10.17,.42,.28);
        box(g,silver,0,4.62,-6.52,13.33,.26,.36,.055);
        box(g,white,0,4.76,-6.52,13.33,.055,.35,.025);
        box(g,ivory,6.49,2.33,-6.52,.33,4.66,.36,.05);
        box(g,orange,6.5,2.35,-6.33,.036,4.6,.035);
        for(let i=0;i<5;i++) box(g,silver,-3.71+i*2,2.48,-6.45,.069,4.14,.12);
        box(g,silver,1.32,.45,-6.44,10.14,.09,.42,.025);
        const shelf=group(g,-4.7,0,-6.08);
        box(shelf,0xc9b69f,0,2.32,-.25,1.84,4.6,.08);
        for(const x of [-.95,.95])box(shelf,white,x,2.32,0,.095,4.65,.72);
        for(let i=0;i<5;i++){
            box(shelf,birch,0,.37+i*.94,0,1.86,.085,.7);
            box(shelf,orange,0,.32+i*.94,.21,1.82,.022,.05);
            if(i===4 || i===2){plant(shelf,.36,.42+i*.94,0,.43);continue;}
            for(let j=0;j<6;j++){
                const h=.38+.21*Math.abs(Math.sin(i+j));
                box(shelf,[0x43757e,0xf4943e,0xffede1,0x31475d][(i+j)%4],-.71+j*.18,.41+i*.94+h/2,0,.158,h,.36);
            }
        }
        plant(g,5.96,0,-5.88,1.25);
        cyl(g,orange,5.96,.13,-5.88,.392,.043);
    }
    wall(0);
    wall(Math.PI/2);
    const brand=group(scene,-5.14,2.39,-5.14,Math.PI/4);
    box(brand,white,0,0,0,2.15,4.76,.19,.05);
    panel(brand,paint(512,512,c=>{
        c.fillStyle='#f5f8fc'; c.fillRect(0,0,512,512);
        c.fillStyle='#009eae'; c.font='300px sans-serif'; c.textAlign='center';
        c.fillText('✦',256,290);
        c.fillStyle='#20374b'; c.font='bold 66px sans-serif'; c.fillText('Nova Studio',256,390);
    }),0,1.48,.102,1.72,1.72);
    function chair(parent, x, z, angle, swivel = false) {
        const g = group(parent, x, 0, z, angle);
        shadow(g, 0, 0, 0, 1.47, 1.47);
        const cloth = swivel ? 0x748191 : 0xb59bda;
        if (swivel) {
            cyl(g, graphite, 0, 0.35, 0, 0.083, 0.57);
            for (let i = 0; i < 5; i++) {
                const leg = group(g, 0, 0.16, 0, (i * 2 * Math.PI) / 5);
                box(leg, graphite, 0, 0, 0.23, 0.07, 0.063, 0.5);
                ball(leg, dark, 0, -0.061, 0.46, 0.08);
            }
        } else {
            for (const a of [-1, 1])
                for (const b of [-1, 1])
                    cyl(g, wood, a * 0.315, 0.29, b * 0.29, 0.055, 0.58, 0.036).rotation.z = -a * 0.13;
        }
        box(g, cloth, 0, 0.605, 0, 0.98, 0.19, 0.93, 0.09);
        box(g, swivel ? ivory : cloth, 0, 1.03, -0.42, 0.96, 0.95, 0.2, 0.098).rotation.x = -0.12;
        if (swivel) box(g, cloth, 0, 1.09, -0.51, 0.88, 0.77, 0.17, 0.08).rotation.x = -0.12;
    }
    // The projector is also a pick target for workflows.
    const hub=group(scene,3.2,0,3.2,Math.PI/4);
    shadow(hub,0,0,0,4.6,4.6);
    cyl(hub,silver,0,.17,0,1.28,.31,1.48);
    cyl(hub,cyan,0,.34,0,1.23,.035);
    cyl(hub,white,0,.39,0,1.09,.09,1.21);
    cyl(hub,cyan,0,.44,0,.89,.02);
    function ring(parent,r,y,tilt,material,thickness=.012) {
        const m=mesh(parent,new THREE.TorusGeometry(r,thickness,8,100),material,0,y,0);
        m.rotation.x=Math.PI/2+tilt;
        m.castShadow=false;
        return m;
    }
    for(const r of [1.72,1.89,2.21])ring(hub,r,.024,0,cyan);
    const projection=group(hub,0,1.78,0);
    const map=paint(1024,512,c=>{
        c.fillStyle='#008995'; c.fillRect(0,0,1024,512);
        c.strokeStyle='#66f9ff88';
        for(let i=0;i<1024;i+=32){
            c.fillStyle='#75ffff66';c.fillRect(i,0,1,512);c.fillRect(0,i,1024,1);
        }
        // Stylised land outlines in equirectangular coordinates.
        const land=new Path2D('M475 218L497 169 549 158 590 175 653 162 692 213 647 257 616 334 575 383 552 371 540 302 513 264 480 253Z M483 149L506 110 545 103 534 86 583 49 678 72 755 41 920 66 998 98 917 127 895 163 857 184 829 232 795 184 750 193 731 245 681 184 656 202 618 148 581 142 555 165 533 133Z M829 320L877 295 902 303 925 344 903 370 869 350 819 356Z M39 81L187 39 330 71 303 111 237 134 239 176 190 174 223 232 182 213 125 135 91 104Z M221 237L275 227 304 254 360 284 321 344 285 377 259 422 247 327 213 277Z M332 39L445 24 417 69 361 97Z');
        c.strokeStyle='#b8ffff';c.lineWidth=2;c.stroke(land);
        c.clip(land);c.fillStyle='#a0fff6';
        for(let y=0;y<512;y+=6)for(let x=0;x<1024;x+=6)c.fillRect(x,y,3.8,3.8);
    });
    const globe=mesh(projection,new THREE.SphereGeometry(1.04,64,40),
        new THREE.MeshBasicMaterial({map,transparent:true,opacity:.91}),0,0,0);
    globe.castShadow=false;
    for(const tilt of [-.25,.25]){
        const track=ring(projection,1.65,0,.06,cyan);
        track.rotation.order='ZXY';
        track.rotation.z=tilt;
        ball(track,cyan,tilt*6.6,0,0,.054);
    }
    const beam=cyl(hub,new THREE.MeshBasicMaterial({color:0x18fffc,transparent:true,opacity:.21,depthWrite:false}),0,.85,0,.96,.81,.58);
    beam.castShadow=false;
    for(let i=0;i<24;i++){
        const ray=group(hub,0,0,0,i*Math.PI/12);
        cyl(ray,cyan,0,.82,.68,.006,.92).rotation.x=.45;
    }
    const rim=ring(projection,1.044,0,-Math.PI/2,cyan,.014);
    rim.rotation.x=-.2;
    hub.traverse(m=>{
        if(m.isMesh && m.material!==shade){
            m.userData.action='open_journey';
            targets.push(m);
        }
    });
    // One shared icon for all handoffs. The line follows the same curve as the packet.
    const documentIcon=paint(96,112,c=>{
        c.lineWidth=7; c.fillStyle='white'; c.strokeStyle='#008c98';
        c.beginPath();c.moveTo(12,8);c.lineTo(60,8);c.lineTo(84,32);
        c.lineTo(84,104);c.lineTo(12,104);c.closePath();c.fill();c.stroke();
        for(const y of [46,63,80]){c.beginPath();c.moveTo(26,y);c.lineTo(70,y);c.stroke();}
    });
    station.packet=(curve)=>{
        const path=group(scene);
        const points=curve.getPoints(24);
        const stroke=new THREE.MeshBasicMaterial({color:0x00c6be});
        const geo=new THREE.BoxGeometry();
        for(let i=1;i<points.length;i++){
            const a=points[i-1], b=points[i], p=a.clone().lerp(b,.5);
            const segment=mesh(path,geo,stroke,p.x,p.y,p.z);
            segment.rotation.y=Math.atan2(b.x-a.x,b.z-a.z);
            segment.scale.set(.054,.026,a.distanceTo(b)+.008);
            segment.castShadow=false;
        }
        const icon=panel(scene,documentIcon,0,0,0,.44,.51);
        icon.material.transparent=true;
        return {
            move(t,camera){
                icon.position.copy(curve.getPoint(t));
                icon.position.y+=.32;
                icon.quaternion.copy(camera.quaternion);
            },
            dispose(){
                scene.remove(icon,path);
                geo.dispose();stroke.dispose();icon.material.dispose();
            }
        };
    };
    station.update=time=>{
        globe.rotation.y=-2.8+time*.09;
        projection.position.y=1.78+.035*Math.sin(time*1.6);
    };
    function monitor(g, accent, index) {
        const display = group(g, index === 4 ? -.72 : -.53, 1.19, -.29, .21);
        display.scale.setScalar(.84);
        box(display, graphite, 0, 0.03, 0, 0.47, 0.055, 0.33);
        box(display, graphite, 0, 0.26, 0, 0.09, 0.5, 0.09);
        box(display, graphite, 0, 0.64, 0, 1.36, 0.88, 0.1, 0.045);
        const badge = new THREE.MeshBasicMaterial({color: 0x00aabf});
        ball(display, badge, 0,.64,-.056,.04,.135,.012);
        ball(display, badge, 0,.64,-.056,.125,.041,.012);
        const screen = paint(320, 192, (c) => {
            c.fillStyle = index === 4 ? '#302c52' : '#fafbff';
            c.fillRect(0, 0, 320, 192);
            c.fillStyle = accent;
            c.fillRect(0, 0, 320, 23);
            c.fillRect(0, 0, 42, 192);
            for (let i = 0; i < 6; i++) {
                c.fillStyle = ['#8262db', accent, '#69bfc9'][i % 3];
                if (index === 4) c.fillRect((i % 3) * 10 + 72, 42 + i * 23, 93 + i * 16, 9);
                else if (index === 1 || index === 2)
                    c.fillRect(65 + i * 40, 171 - (((i * 37) % 89) + 42), 27, ((i * 37) % 89) + 42);
                else c.fillRect(75, 41 + 22 * i, 195 - (i % 3) * 28, 10);
            }
        });
        const panel = mesh(display, plane, new THREE.MeshBasicMaterial({ map: screen }), 0, 0.64, 0.055);
        panel.scale.set(1.26, 0.75, 1);
        box(g, white, -0.27, 1.215, 0.25, 0.9, 0.05, 0.32, 0.022);
        for (let i = 0; i < 3; i++) box(g, 0x999cb2, -0.27, 1.245, 0.16 + i * 0.09, 0.79, 0.012, 0.045);
        ball(g, white, 0.44, 1.23, 0.28, 0.095, 0.065, 0.138);
    }
    const deskGlow=new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,map:paint(128,128,c=>{
        const g=c.createRadialGradient(64,64,0,64,64,64);
        g.addColorStop(0,'#ffaf32ed');g.addColorStop(1,'#ff780000');
        c.fillStyle=g;c.fillRect(0,0,128,128);
    })});
    function station(cfg, index) {
        const root = group(scene, ...cfg.islandPos.toArray(), [1.57, 0, 1.57, 0, 0.785][index]);
        if (index === 1 || index === 3) root.scale.x = -1;
        const tint = 0xa5d9db;
        shadow(root,0,0,0,4.8,3.9);
        const haloRing=box(root,new THREE.MeshBasicMaterial({color:0xff8412,transparent:true,opacity:0}),
            0,1.05,1.063,2.95,.072,.035);
        const desk = group(root, 0, 0, .42, Math.PI);
        box(desk, birch, 0, 1.11, 0, 3.07, 0.16, 1.26, 0.073);
        box(desk,ivory,0,.56,-.4,3,.96,.43,.05);
        box(desk,silver,0,.082,-.4,2.94,.14,.38,.02);
        box(desk,orange,0,1.078,-.633,2.94,.025,.018);
        box(desk, ivory, -0.99, 0.595, 0, 0.7, 0.94, 0.95, 0.05);
        for (let i = 0; i < 3; i++) {
            box(desk, white, -0.99, 0.33 + i * 0.28, 0.479, 0.64, 0.262, 0.046, 0.018);
            box(desk, graphite, -0.99, 0.38 + i * 0.28, 0.509, 0.22, 0.031, 0.02);
        }
        plant(desk, -1.25, 1.19, -0.08, 0.365);
        mug(desk, 1.14, 1.19, 0.24, tint);
        monitor(desk, cfg.accentHex, index);
        chair(root, -.35, -.76, index === 4 ? 0 : -.32, true);
        const body = group(root, -.35, .08, -.67, index === 4 ? 0 : -.32);
        const hands=[];
        ball(body, white, 0, 1.137, 0, 0.359, 0.475, 0.339);
        for (const s of [-1, 1]) {
            ball(body, tint, s * 0.346, 1.22, 0.15, 0.133, 0.144, 0.265).rotation.x = 0.38;
            hands.push(ball(body, white, s * 0.346, 1.14, 0.41, 0.123));
        }
        const head = group(body, 0, 1.81, 0);
        head.userData.hands=hands;
        head.scale.setScalar(1.21);

        box(head, white, 0, 0, 0, 1.06, 0.84, 0.855, 0.365);
        box(head, dark, 0, -0.012, 0.355, 0.875, 0.583, 0.235, 0.117);
        const eyes = group(head, 0, 0, 0.479);
        const glow = new THREE.MeshBasicMaterial({ color: 0x33f9fa });
        mesh(head, new THREE.TorusGeometry(.081,.014,6,16,2), glow, 0,-.042,.479).rotation.z = 3.71;
        for (const s of [-1, 1]) {
            ball(head, glow, s * 0.51, 0, 0, 0.114, 0.204, 0.21);
            ball(eyes, glow, s * 0.196, 0.018, 0, 0.058, 0.108, 0.026);
        }
        for(const s of [-1,1]) ball(head,silver,s*.55,0,0,.102,.175,.18);
        // Distinct silhouettes stay readable at the room's overview scale.
        const role=['research','analysis','planning','design','writing'].indexOf(cfg.id);
        if(role===0 || role===1) {
            for(const s of [-1,1])
                mesh(head,new THREE.TorusGeometry(.162,.019,8,role ? 6 : 24),glow,s*.197,.018,.5);
            box(head,glow,0,.04,.5,.068,.025,.02);
        } else if(role===2) {
            for(const s of [-1,1])
                ball(head,glow,s*.087,.624,0,.065,.157,.04).rotation.z=-s*.83;
        } else if(role===3) {
            const cap=group(head,0,.36,0,.2);
            cap.rotation.z=.18;
            ball(cap,0xff9259,0,0,0,.49,.144,.417);
            ball(cap,0xffbc55,0,.15,0,.064);
        } else if(role===4) {
            mesh(head,new THREE.TorusGeometry(.55,.044,8,28,Math.PI),glow,0,.012,0).scale.y=.86;
            for(const s of [-1,1]) ball(head,glow,s*.579,0,0,.088,.184,.189);
        }
        // A single picking volume also covers gaps between the chair, keyboard and screens.
        const hit = box(root, white, 0, 1.15, 0, 3.36, 2.25, 2.54);
        hit.visible = false;
        hit.userData.sysId = cfg.id;
        targets.push(hit);
        const light=mesh(root,plane,deskGlow,0,1.205,.38);
        light.rotation.x=-Math.PI/2;
        light.scale.set(3.4,1.48,1);
        light.castShadow=false;

        light.visible=false;
        haloRing.userData.light=light;
        return { root, haloRing, head, eyes };
    }
    return station;
}
