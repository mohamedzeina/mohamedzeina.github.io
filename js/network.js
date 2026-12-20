// A schematic replay of measured Packet Tracer outcomes. No live network requests.
(() => {
  const lab = document.querySelector('.net-lab');
  const map = lab.querySelector('.net-map');
  const wires = map.querySelector('svg');
  const scenario = lab.querySelector('select');
  const modes = [...lab.querySelectorAll('.net-mode button')];
  const log = lab.querySelector('.net-log');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const glyphs = {
    pc: '<rect x="5" y="5" width="30" height="20" rx="2"/><path d="M6 20h28M20 25v5m-8 0h16M11 10l3 3-3 3m6 0h6"/>',
    sw: '<path d="M2 15l5-7h26l5 7v11H2zM2 15h36M7 20h3m3 0h3m3 0h3m3 0h3m4 0h1"/>',
    router: '<path d="M4 12v11a16 7 0 0 0 32 0V12"/><ellipse cx="20" cy="12" rx="16" ry="7"/><path d="M11 12h18m-4-3 4 3-4 3m-10-6-4 3 4 3M10 23l2 1m4 1h2"/>',
    ap: '<path d="M5 12Q20 -2 35 12M10 17Q20 7 30 17M16 21Q20 17 24 21"/><rect x="5" y="25" width="30" height="6"/>',
    server: '<rect x="9" y="2" width="22" height="30" rx="2"/><path d="M13 9h14M13 15h14M13 25h3"/>',
  };

  // Selected lines from Week 12 show run, grouped by function. No login details.
  const limit = `ip access-list standard ADMIN_LIMIT
 permit 10.0.18.0 0.0.0.31
 permit 10.0.16.0 0.0.0.127`;
  const shop = `ip dhcp pool ADMIN-10
 network 10.0.18.0 255.255.255.224
 default-router 10.0.18.1
ip dhcp pool PATRON-20
 network 10.0.18.32 255.255.255.224
 default-router 10.0.18.33
!
interface GigabitEthernet0/0.20
 encapsulation dot1Q 20
 ip address 10.0.18.33 255.255.255.224
 ip access-group CAFE_FILTER in
 ipv6 address 2001:DB8:1:2::1/64
!
router ospf 1
 passive-interface GigabitEthernet0/0.10
 network 10.0.18.1 0.0.0.0 area 1
 network 172.16.0.2 0.0.0.0 area 1
!
ip access-list extended CAFE_FILTER
 permit tcp 10.0.18.32 0.0.0.31 10.0.18.0 0.0.0.31 eq 443
 permit tcp 10.0.18.32 0.0.0.31 10.0.18.0 0.0.0.31 eq 32400
 permit tcp 10.0.18.32 0.0.0.31 10.0.18.0 0.0.0.31 eq 32469
 permit udp 10.0.18.32 0.0.0.31 10.0.18.0 0.0.0.31 eq 1900
 permit udp 10.0.18.32 0.0.0.31 10.0.18.0 0.0.0.31 eq 5353
 deny ip 10.0.18.32 0.0.0.31 10.0.18.0 0.0.0.31
 permit ip any any
!
${limit}
ntp server 2.2.2.2`;
  const shopSwitch = first => `ip arp inspection vlan 1,10,20
spanning-tree mode rapid-pvst
spanning-tree vlan 1,10,20 priority ${first ? 24576 : 28672}
!
interface FastEthernet0/1
 switchport access vlan ${first ? 10 : 20}
 ip dhcp snooping limit rate 5
 switchport port-security
 spanning-tree portfast
 spanning-tree bpduguard enable
!
interface FastEthernet0/2
 channel-group 1 mode active
interface FastEthernet0/3
 channel-group 1 mode active
!
${limit}`;
  const gateways = ['10.0.16.1','10.0.16.129','10.0.17.1','10.0.17.129'];
  const roles = ['Management','Internal','Video','Guest'];
  function shelterRouter(first) {
    const vlans = gateways.map((gateway,i) => {
      const id = (i+1)*10;
      return `interface FastEthernet0/0.${id}
 encapsulation dot1Q ${id}
 standby version 2
 standby ${id} ip ${gateway}
${first ? ' standby ' + id + ' priority 105\n' : ''} standby ${id} preempt`;
    });
    return vlans.join('\n!\n') + `
!
router ospf 1
 network 10.0.16.0 0.0.1.255 area 0
${first ? ' network 172.16.0.1 0.0.0.0 area 1\n' : ''} default-information originate
!
ip nat inside source list 1 interface FastEthernet0/1 overload
ip route 0.0.0.0 0.0.0.0 216.0.5.1
ntp master 1`;
  }
  const distribution = priority => `spanning-tree mode rapid-pvst
spanning-tree vlan 1,10,20,30,40 priority ${priority}
!
interface FastEthernet0/1
 switchport mode trunk
interface FastEthernet0/6
 channel-group 1 mode active
interface FastEthernet0/7
 channel-group 1 mode active
!
${limit}`;
  const access = id => `spanning-tree mode rapid-pvst
interface FastEthernet0/3
 switchport access vlan ${id}
 switchport mode access
 spanning-tree portfast
 spanning-tree bpduguard enable
!
${limit}`;

  // Wide and narrow grid positions are [column,row].
  const devices = [
    ['AP0','ap',[2,1],[2,1],'Lightweight AP · DS-SW1 Fa0/4. Wireless service was not tested.'],
    ['Admin','pc',[1,2],[1,2],'VLAN 10 · DHCP lease 10.0.18.8/27 · Gateway 10.0.18.1'],
    ['DS-SW1','sw',[2,2],[2,2],'10.0.18.2 · Admin access, LACP and the router trunk. Sticky MAC learning on the Admin port.',shopSwitch(true)],
    ['DS-RTR1','router',[4,2],[1,4],'Coffee Shop gateway · DHCP, inter-VLAN routing, OSPF area 1 and static IPv6 routes. The original OSPF configuration omitted Patron.',shop],
    ['Patron','pc',[1,4],[4,3],'VLAN 20 · DHCP lease 10.0.18.34/27 · Gateway 10.0.18.33'],
    ['DS-SW2','sw',[2,4],[2,3],'10.0.18.3 · Patron and Plex access. Fa0/2 and Fa0/3 form an LACP bundle to DS-SW1.',shopSwitch(false)],
    ['Plex','server',[3,4],[3,4],'Plex server · DS-SW2 Fa0/4. The café ACL permits selected TCP and UDP ports into the Admin subnet.'],
    ['AP1','ap',[2,5],[2,4],'Lightweight AP · DS-SW2 Fa0/5. Wireless service was not tested.'],
    ['ISP','router',[7,1],[3,5],'ISPRouter · Simulated internet with two loopbacks.', 'ip address 1.1.1.1 255.255.255.255\nip address 8.8.8.8 255.255.255.255\nip address 216.0.5.1 255.255.255.0\ntransport input ssh'],
    ['Switch8','sw',[7,2],[3,6],'Layer 2 transit switch on 216.0.5.0/24. Connects both shelter routers to the ISP.', 'hostname Switch'],
    ['FS-RTR1','router',[5,2],[1,6],'Preferred HSRP gateway · Priority 105. Serves four DHCP pools and connects OSPF areas 0 and 1.',shelterRouter(true)],
    ['FS-RTR2','router',[8,2],[4,6],'Backup HSRP gateway · Default priority 100. Separate uplink to the ISP segment.',shelterRouter(false)],
    ['FS-SW1','sw',[5,3],[1,7],'Distribution · Lower Rapid PVST+ priority. LACP peer of FS-SW2.',distribution(4096)],
    ['FS-SW2','sw',[8,3],[4,7],'Distribution · Redundant uplinks for all four access switches.',distribution(8192)],
    ...roles.map((role,i)=>['FS-SW'+(i+3),'sw',[5+i,4],[1+i,8],role+' access · Dual uplinks to FS-SW1 and FS-SW2.',access(10*(i+1))]),
    ...roles.map((role,i)=>['FS-PC'+(i+1),'pc',[5+i,5],[1+i,9],role+' · VLAN '+10*(i+1)+' · Virtual gateway '+gateways[i]]),
  ];
  const nav = [...lab.querySelectorAll('.net-nav button')];
  const plan = lab.querySelector('.net-plan');
  const tools = lab.querySelector('.net-tools');
  const ping = lab.querySelector('.net-ping');
  const hint = lab.querySelector('.net-hint');
  const dialog = document.createElement('dialog');
  dialog.className = 'net-dialog';
  dialog.setAttribute('aria-labelledby','net-title');
  dialog.innerHTML = '<form method="dialog"><strong id="net-title"></strong><button>Close ×</button></form><p></p><small>Week 12 · show run · selected lines</small><pre tabindex="0"></pre>';
  document.body.append(dialog);
  dialog.addEventListener('keydown', e => e.stopPropagation());
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });

  // Move the same lab into the modal so diagnostics and open subnet rows survive.
  const viewer = document.getElementById('net-viewer');
  const viewport = lab.querySelector('.net-viewport');
  const expand = document.querySelector('.net-expand');
  const placeholder = document.createElement('div');
  placeholder.className = 'net-lab';
  const [minus, fit, plus] = viewer.querySelectorAll('.net-zoom button');
  let zoom = 1;
  function scaleMap(next) {
    const x = (viewport.scrollLeft + viewport.clientWidth / 2) / viewport.scrollWidth;
    const y = (viewport.scrollTop + viewport.clientHeight / 2) / viewport.scrollHeight;
    zoom = next;
    map.style.setProperty('--scale', zoom);
    minus.disabled = zoom === 1;
    plus.disabled = zoom === 2;
    fit.textContent = zoom === 1 ? 'Fit' : zoom * 100 + '%';
    viewport.scrollLeft = viewport.scrollWidth * x - viewport.clientWidth / 2;
    viewport.scrollTop = viewport.scrollHeight * y - viewport.clientHeight / 2;
  }
  plus.onclick = () => scaleMap(zoom + 0.25);
  minus.onclick = () => scaleMap(zoom - 0.25);
  fit.onclick = () => {
    scaleMap(1);
    viewport.scrollTo(0, 0);
  };
  expand.onclick = () => {
    placeholder.style.height = lab.offsetHeight + 'px';
    lab.replaceWith(placeholder);
    viewer.append(lab);
    viewer.showModal();
    scaleMap(1);
    viewport.scrollTo(0, 0);
    draw();
  };
  viewer.querySelector('.net-close').onclick = () => viewer.close();
  viewer.addEventListener('keydown', e => e.stopPropagation());
  viewer.addEventListener('close', () => {
    map.style.removeProperty('--scale');
    placeholder.replaceWith(lab);
    expand.focus({preventScroll:true});
    draw();
  });

  const buttons = devices.map(([name,type,wide,narrow,detail,config]) => {
    const b = document.createElement('button');
    b.setAttribute('aria-label','Inspect '+name);
    b.setAttribute('aria-haspopup','dialog');
    b.style.setProperty('--x',wide[0]);
    b.style.setProperty('--y',wide[1]);
    b.style.setProperty('--mx',narrow[0]);
    b.style.setProperty('--my',narrow[1]);
    b.innerHTML = '<svg aria-hidden="true" viewBox="0 0 40 34">'+glyphs[type]+'</svg><span>'+name+'</span>';
    b.onclick = () => {
      if (animation) replay(false);
      dialog.querySelector('strong').textContent = name;
      dialog.querySelector('p').textContent = detail;
      dialog.querySelector('small').hidden = !config;
      const pre = dialog.querySelector('pre');
      pre.hidden = !config;
      pre.textContent = config || '';
      dialog.showModal();
      pre.scrollTop = 0;
    };
    map.append(b);
    return b;
  });
  // Device indexes in diagram order. A third value marks a two-link LACP bundle.
  const links = [
    [0,2],[1,2],[2,3],[4,5],[5,2,true],[6,5],[7,5],[3,10],
    [8,9],[10,9],[11,9],[10,12],[11,13],[12,13,true],
    ...roles.flatMap((_,i)=>[[12,14+i],[13,14+i],[14+i,18+i]]),
  ];
  const lines = links.map(() => {
    const line = document.createElementNS(wires.namespaceURI,'path');
    wires.append(line);
    return line;
  });
  // Highlight direct links only, leaving diagnostic routes intact.
  function traceNeighbors(index) {
    links.forEach(([a,b], i) => lines[i].classList.toggle('neighbor', a === index || b === index));
  }
  buttons.forEach((button, i) => {
    button.onpointerenter = e => { if (e.pointerType === 'mouse') traceNeighbors(i); };
    button.onfocus = () => traceNeighbors(i);
    button.onpointerleave = button.onblur = () => traceNeighbors(-1);
  });
  function coords(i) {
    const b = buttons[i];
    return [b.offsetLeft+b.offsetWidth/2,b.offsetTop+b.firstChild.getBoundingClientRect().height/2];
  }
  function draw() {
    if (!map.offsetWidth) {
      if (animation) replay(false);
      return;
    }
    if (animation) replay(false);
    links.forEach(([a,b,pair],i)=>{
      const [x,y] = coords(a);
      const [u,v] = coords(b);
      const segment = offset => {
        const dx = x === u ? offset : 0;
        const dy = y === v ? offset : 0;
        return `M${x+dx} ${y+dy}L${u+dx} ${v+dy}`;
      };
      lines[i].setAttribute('d',pair ? segment(-3)+segment(3) : segment(0));
    });
  }

  function subnet(label, ip, prefix, gateway, v6) {
    const [base,last] = [ip.slice(0,ip.lastIndexOf('.')+1),Number(ip.split('.').pop())];
    const size = 2 ** (32-prefix);
    const row = document.createElement('details');
    row.innerHTML = `<summary>${label} <code>${ip}/${prefix}</code></summary>
      <p>Hosts · ${base}${last+1} – ${base}${last+size-2} (${size-2})<br>
      Broadcast · ${base}${last+size-1}<br>${gateway}${v6 ? '<br>IPv6 · 2001:db8:1:'+v6+'::/64' : ''}</p>`;
    plan.append(row);
  }
  function heading(text) {
    const h = document.createElement('strong');
    h.textContent = text;
    plan.append(h);
  }
  heading('Coffee Shop · 10.0.18.0/26 → 2 × /27');
  subnet('10 Admin','10.0.18.0',27,'Gateway · 10.0.18.1',1);
  subnet('20 Patron','10.0.18.32',27,'Gateway · 10.0.18.33',2);
  heading('Fallout Shelter · 10.0.16.0/23 → 4 × /25');
  roles.forEach((role,i)=>subnet(10*(i+1)+' '+role,'10.0.'+(16+Math.floor(i/2))+'.'+(i%2*128),25,'HSRP gateway · '+gateways[i],4+i));
  heading('Inter-site link');
  subnet('Serial WAN','172.16.0.0',30,'Shelter · .1 / Shop · .2',3);
  heading('Simulated ISP');
  subnet('Transit','216.0.5.0',24,'ISP · .1 / FS-RTR1 · .2 / FS-RTR2 · .3');

  const tests = {
    ospf: { route:[4,5,2,3,10], target:'172.16.0.1',
      before:'DS-RTR1 omitted 10.0.18.32/27 from OSPF. Replies had no route back to Patron.',
      after:'Advertising VLAN 20 in OSPF area 1 restored the return route to Patron.' },
    nat: { route:[1,2,3,10,9,8], target:'8.8.8.8',
      before:'FS-RTR1 received shop traffic on Serial0/0/0 without translating its source.',
      after:'Marking Serial0/0/0 as NAT inside let FS-RTR1 translate shop traffic.' },
    acl: { route:[4,5,2,3], target:'10.0.18.8',
      blocked:'CAFE_FILTER denied all four pings to Admin by design. Selected service ports remain permitted.' },
  };
  const dot = document.createElement('i');
  dot.hidden = true;
  map.append(dot);
  let fixed = true;
  let offline = false;
  let animation;
  function stop() {
    if (animation) {
      animation.onfinish = null;
      animation.cancel();
      animation = null;
    }
    dot.hidden = true;
  }
  function report(command,result,text,status) {
    log.dataset.status = status;
    log.querySelector('code').textContent = command;
    log.querySelector('strong').textContent = result;
    log.querySelector('p').textContent = text;
  }
  function highlight(route,fail) {
    buttons.forEach((b,i)=>{
      b.classList.toggle('on-path',route.includes(i));
      b.classList.toggle('net-stop',i===fail);
    });
    links.forEach(([a,b],i)=>lines[i].classList.toggle('on-path',
      route.some((id,j)=>id===a && route[j+1]===b || id===b && route[j+1]===a)));
  }
  function replay(animate=true) {
    stop();
    const test = tests[scenario.value];
    modes[0].parentElement.hidden = !test || !!test.blocked;
    ping.textContent = test ? '▶ Ping' : offline ? 'Restore R1' : 'Take R1 offline';
    if (!test) {
      highlight(offline ? [18,14,12,13,11] : [18,14,12,10],offline ? 10 : -1);
      report('HSRP simulation',offline?'FS-RTR2 active':'FS-RTR1 active',
        offline ? 'FS-RTR2 takes over all four virtual gateways. Clients keep the same gateway IPs.' :
        'FS-RTR1 has priority 105 versus 100. Preemption lets it take back all four gateways after recovery.','info');
      return;
    }
    modes.forEach((b,i)=>b.setAttribute('aria-pressed',String(fixed===!!i)));
    const {route,blocked} = test;
    const pass = fixed && !blocked;
    highlight(route,pass ? -1 : blocked ? 3 : 10);
    const command = devices[route[0]][0]+' > ping '+test.target;
    const finish = ()=>{
      stop();
      report(command,blocked?'Blocked':pass?'4/4 replies':'0/4 replies',
        blocked || (fixed?test.after:test.before),blocked?'policy':pass?'pass':'fail');
    };
    if (!animate || motion.matches) return finish();
    report(command,'Tracing…','Packet Tracer replay','info');
    const path = pass ? route.concat(route.slice(0,-1).reverse()) : route;
    dot.hidden = false;
    animation = dot.animate(path.map(i=>{
      const [x,y] = coords(i);
      return {left:x+'px',top:y+'px'};
    }),{duration:(path.length-1)*220});
    animation.onfinish = finish;
  }
  function view(index) {
    stop();
    nav.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
    plan.hidden = index!==1;
    viewport.hidden = lab.querySelector('.net-bar').hidden = index===1;
    viewer.querySelector('.net-zoom').hidden = index===1;
    hint.hidden = index!==0;
    tools.hidden = log.hidden = index!==2;
    lab.classList.toggle('diagnosing',index===2);
    if (index===2) replay(false);
    else highlight([]);
  }
  nav.forEach((b,i)=>b.onclick=()=>view(i));
  modes.forEach((b,i)=>b.onclick=()=>{fixed=!!i;replay()});
  scenario.onchange=()=>{offline=false;replay()};
  ping.onclick=()=>{if (scenario.value==='hsrp') offline=!offline;replay()};
  new ResizeObserver(draw).observe(map);
})();
