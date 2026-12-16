const KQ_STYLES = `
:host{display:block;--kq-font:"Nunito","SF Pro Rounded",ui-rounded,"Segoe UI Variable Display","Segoe UI",system-ui,sans-serif}
*{box-sizing:border-box}
button{font:inherit;color:inherit;border:0;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent}
input,select,textarea{font:inherit;color:inherit}
.kq{--accent:#7c5cff;font-family:var(--kq-font);color:var(--kq-text);position:relative;isolation:isolate;
  container-type:inline-size;border-radius:var(--kq-radius,28px);overflow:hidden;min-height:220px;
  background:var(--kq-bg);padding:clamp(12px,2.6cqi,24px);-webkit-font-smoothing:antialiased;user-select:none;-webkit-user-select:none}
.kq.full{border-radius:0;min-height:100vh;min-height:100dvh;padding-top:max(var(--kq-top-pad,14px),env(safe-area-inset-top))}
.kq.dark{--kq-bg:#0d0b26;--kq-text:#f6f4ff;--kq-sub:rgba(232,229,255,.66);--kq-faint:rgba(232,229,255,.42);
  --kq-glass:rgba(255,255,255,.065);--kq-glass2:rgba(255,255,255,.11);--kq-glass3:rgba(255,255,255,.17);
  --kq-line:rgba(255,255,255,.13);--kq-shadow:0 18px 50px -18px rgba(0,0,0,.65);--kq-input:rgba(0,0,0,.28);
  --kq-ok:#34d399;--kq-warn:#fbbf24;--kq-bad:#fb7185;--kq-gold:#fde68a}
.kq.light{--kq-bg:#f5f2ff;--kq-text:#1d1748;--kq-sub:rgba(29,23,72,.62);--kq-faint:rgba(29,23,72,.4);
  --kq-glass:rgba(255,255,255,.62);--kq-glass2:rgba(255,255,255,.82);--kq-glass3:#fff;
  --kq-line:rgba(29,23,72,.09);--kq-shadow:0 18px 40px -20px rgba(60,40,140,.35);--kq-input:rgba(255,255,255,.9);
  --kq-ok:#10b981;--kq-warn:#f59e0b;--kq-bad:#f43f5e;--kq-gold:#f59e0b}
.aurora{position:absolute;inset:0;z-index:-1;overflow:hidden;pointer-events:none}
.aurora i{position:absolute;border-radius:50%;filter:blur(60px);opacity:.55;animation:kqfloat 18s ease-in-out infinite alternate}
.dark .aurora i:nth-child(1){width:60%;height:55%;left:-12%;top:-18%;background:var(--accent)}
.dark .aurora i:nth-child(2){width:50%;height:50%;right:-15%;top:5%;background:#22d3ee;opacity:.28;animation-delay:-6s}
.dark .aurora i:nth-child(3){width:70%;height:50%;left:15%;bottom:-30%;background:#d946ef;opacity:.3;animation-delay:-12s}
.light .aurora i{opacity:.35}
.light .aurora i:nth-child(1){width:60%;height:55%;left:-12%;top:-18%;background:var(--accent)}
.light .aurora i:nth-child(2){width:50%;height:50%;right:-15%;top:5%;background:#67e8f9}
.light .aurora i:nth-child(3){width:70%;height:50%;left:15%;bottom:-30%;background:#f0abfc}
.grain{position:absolute;inset:0;z-index:-1;opacity:.05;pointer-events:none;
  background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence baseFrequency='.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='120' height='120' filter='url(%23n)'/%3E%3C/svg%3E")}
@keyframes kqfloat{to{transform:translate3d(6%,8%,0) scale(1.12)}}
.glass{background:var(--kq-glass);border:1px solid var(--kq-line);border-radius:22px;
  backdrop-filter:blur(18px) saturate(140%);-webkit-backdrop-filter:blur(18px) saturate(140%)}
.row{display:flex;align-items:center;gap:10px}
.grow{flex:1;min-width:0}
.sub{color:var(--kq-sub)}
.faint{color:var(--kq-faint)}
.hidden{display:none!important}
.ico{width:20px;height:20px;fill:currentColor;flex:none}
.ico svg{width:100%;height:100%;display:block;fill:currentColor}

/* header */
.top{display:flex;align-items:center;gap:clamp(10px,2cqi,16px);padding:clamp(12px,2.2cqi,18px);margin-bottom:14px;position:relative}
.logo{width:46px;height:46px;display:grid;place-items:center;border-radius:16px;flex:none;transition:transform .2s}
.logo:active{transform:scale(.92)}
.logo.holding{animation:kqhold 1s linear forwards}
@keyframes kqhold{to{transform:scale(.85) rotate(-8deg);filter:drop-shadow(0 0 14px var(--accent))}}
.avatar{width:clamp(52px,11cqi,72px);aspect-ratio:1;border-radius:24px;display:grid;place-items:center;flex:none;
  font-size:clamp(28px,6cqi,40px);background:linear-gradient(145deg,color-mix(in srgb,var(--accent) 85%,#fff 15%),color-mix(in srgb,var(--accent) 70%,#000 30%));
  box-shadow:0 10px 26px -8px var(--accent),inset 0 1px 0 rgba(255,255,255,.35)}
.hello small{display:block;font-size:13px;font-weight:700;color:var(--kq-sub);letter-spacing:.02em}
.hello h1{margin:0;font-size:clamp(22px,5cqi,32px);font-weight:900;letter-spacing:-.02em;line-height:1.05;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wallet{display:flex;align-items:center;gap:8px;padding:8px 14px 8px 10px;border-radius:999px;background:var(--kq-glass2);border:1px solid var(--kq-line);flex:none}
.wallet .coin{font-size:24px;filter:drop-shadow(0 2px 6px rgba(253,230,138,.45))}
.wallet b{font-size:clamp(20px,4.4cqi,28px);font-weight:900;font-variant-numeric:tabular-nums;letter-spacing:-.02em}
.wallet small{font-size:12px;font-weight:700;color:var(--kq-sub)}
.wallet.bump{animation:kqbump .6s cubic-bezier(.3,1.6,.5,1)}
@keyframes kqbump{40%{transform:scale(1.15)}}
.pill{display:inline-flex;align-items:center;gap:5px;padding:5px 10px;border-radius:999px;font-size:12.5px;font-weight:800;background:var(--kq-glass2);border:1px solid var(--kq-line);white-space:nowrap}
.pill.fire{color:#fb923c}
.pill.fire .ico{width:15px;height:15px}
.iconbtn{width:42px;height:42px;border-radius:14px;display:grid;place-items:center;background:var(--kq-glass2);border:1px solid var(--kq-line);flex:none;position:relative;transition:transform .15s,background .2s}
.iconbtn:hover{background:var(--kq-glass3)}
.iconbtn:active{transform:scale(.92)}
.iconbtn .ico{width:20px;height:20px}
.badge{position:absolute;top:-6px;right:-6px;min-width:20px;height:20px;padding:0 6px;border-radius:999px;background:var(--kq-bad);color:#fff;font-size:11px;font-weight:900;display:grid;place-items:center;box-shadow:0 0 0 3px var(--kq-bg)}
@container (max-width:520px){.top .hello small{display:none}.wallet small{display:none}.top .pill.fire{display:none}}
@container (max-width:440px){.top .logo{display:none}.top{gap:10px;padding:12px}.wallet{padding:6px 11px 6px 8px}.wallet .coin{font-size:20px}}

/* progress */
.prog{display:flex;align-items:center;gap:16px;padding:14px 18px;margin-bottom:14px}
.ring{--p:0;width:64px;height:64px;border-radius:50%;flex:none;display:grid;place-items:center;position:relative;
  background:conic-gradient(var(--accent) calc(var(--p)*1%),var(--kq-glass2) 0)}
.ring::before{content:"";position:absolute;inset:7px;border-radius:50%;background:var(--kq-bg);opacity:.92}
.ring span{position:relative;font-weight:900;font-size:15px}
.ring.done{background:conic-gradient(var(--kq-ok) 100%,transparent 0)}
.prog h2{margin:0;font-size:18px;font-weight:900}
.prog p{margin:2px 0 0;font-size:13.5px;color:var(--kq-sub);font-weight:700}
.bar{height:8px;border-radius:99px;background:var(--kq-glass2);overflow:hidden}
.bar i{display:block;height:100%;border-radius:inherit;background:linear-gradient(90deg,var(--accent),color-mix(in srgb,var(--accent) 50%,#fde68a));transition:width .6s cubic-bezier(.2,.9,.3,1)}

/* tabs */
.tabs{display:flex;gap:6px;padding:5px;border-radius:18px;margin-bottom:16px;position:relative}
.tab{flex:1;padding:11px 8px;border-radius:14px;font-weight:900;font-size:14.5px;color:var(--kq-sub);display:flex;align-items:center;justify-content:center;gap:8px;transition:color .2s,background .25s}
.tab.on{color:var(--kq-text);background:var(--kq-glass3);box-shadow:0 6px 18px -10px rgba(0,0,0,.5)}
.tab .em{font-size:18px}
.ptabs{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding:5px;border-radius:18px;margin-bottom:16px}
.ptabs::-webkit-scrollbar{display:none}
.ptabs .tab{flex:none;padding:10px 14px;font-size:13.5px}
.ptabs .tab .ico{width:17px;height:17px}
.ptabs .tab .cnt{background:var(--kq-bad);color:#fff;border-radius:99px;font-size:11px;padding:1px 7px}

/* sections & task tiles */
.sect{margin:18px 2px 10px;display:flex;align-items:center;gap:8px;font-size:13px;font-weight:900;letter-spacing:.06em;text-transform:uppercase;color:var(--kq-sub)}
.sect:first-child{margin-top:4px}
.sect .line{flex:1;height:1px;background:var(--kq-line)}
.sect.overdue{color:var(--kq-bad)}
.tasks{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:10px}
.task{display:flex;align-items:center;gap:14px;padding:12px 12px 12px 12px;border-radius:22px;position:relative;
  background:var(--kq-glass);border:1px solid var(--kq-line);transition:transform .2s,opacity .3s,background .3s}
.task .ti{width:54px;height:54px;border-radius:18px;display:grid;place-items:center;font-size:30px;flex:none;
  background:color-mix(in srgb,var(--accent) 22%,transparent);border:1px solid color-mix(in srgb,var(--accent) 35%,transparent)}
.task .ti img{width:100%;height:100%;object-fit:contain;border-radius:inherit}
.task h3{margin:0;font-size:16.5px;font-weight:850;line-height:1.2;overflow-wrap:anywhere}
.task .desc{margin:3px 0 0;font-size:12.5px;color:var(--kq-sub);font-weight:600;line-height:1.3}
.meta{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
.chip{display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:99px;font-size:12px;font-weight:800;background:var(--kq-glass2);color:var(--kq-sub)}
.chip.pts{color:var(--kq-gold);background:color-mix(in srgb,var(--kq-gold) 14%,transparent)}
.chip.late{color:var(--kq-bad);background:color-mix(in srgb,var(--kq-bad) 15%,transparent)}
.chip.wait{color:var(--kq-warn);background:color-mix(in srgb,var(--kq-warn) 15%,transparent)}
.chip.ok{color:var(--kq-ok);background:color-mix(in srgb,var(--kq-ok) 15%,transparent)}
.check{width:58px;height:58px;border-radius:50%;flex:none;display:grid;place-items:center;position:relative;
  border:3px solid color-mix(in srgb,var(--accent) 70%,transparent);background:var(--kq-glass2);transition:transform .2s cubic-bezier(.3,1.6,.5,1),background .3s,border-color .3s}
.check .ico{width:30px;height:30px;opacity:0;transform:scale(.4);transition:all .25s cubic-bezier(.3,1.6,.5,1)}
.check:hover .ico{opacity:.35;transform:scale(.9)}
.check:active{transform:scale(.88)}
.task.pending{border-color:color-mix(in srgb,var(--kq-warn) 45%,transparent)}
.task.pending .check{border-color:var(--kq-warn);background:color-mix(in srgb,var(--kq-warn) 18%,transparent);color:var(--kq-warn)}
.task.pending .check .ico{opacity:1;transform:none;animation:kqtilt 2.4s ease-in-out infinite}
@keyframes kqtilt{0%,70%{transform:rotate(0)}85%{transform:rotate(180deg)}100%{transform:rotate(180deg)}}
.task.done{opacity:.62}
.task.done h3{text-decoration:line-through;text-decoration-thickness:2px;text-decoration-color:color-mix(in srgb,var(--kq-text) 45%,transparent)}
.task.done .check{border-color:var(--kq-ok);background:var(--kq-ok);color:#06281d;box-shadow:0 8px 22px -8px var(--kq-ok)}
.task.done .check .ico{opacity:1;transform:none}
.task.overdue{border-color:color-mix(in srgb,var(--kq-bad) 45%,transparent)}
.task.pop{animation:kqpop .55s cubic-bezier(.3,1.6,.5,1)}
@keyframes kqpop{30%{transform:scale(1.035)}}
.anim .task,.anim .reward,.anim .kidtile,.anim .prow{animation:kqin .45s cubic-bezier(.2,.9,.3,1) both}
.anim .task:nth-child(2),.anim .reward:nth-child(2),.anim .kidtile:nth-child(2){animation-delay:.04s}
.anim .task:nth-child(3),.anim .reward:nth-child(3),.anim .kidtile:nth-child(3){animation-delay:.08s}
.anim .task:nth-child(4),.anim .reward:nth-child(4),.anim .kidtile:nth-child(4){animation-delay:.12s}
.anim .task:nth-child(n+5),.anim .reward:nth-child(n+5){animation-delay:.16s}
@keyframes kqin{from{opacity:0;transform:translateY(10px) scale(.98)}}

.empty{text-align:center;padding:38px 20px}
.empty .big{font-size:64px;line-height:1;margin-bottom:10px;animation:kqbob 3s ease-in-out infinite}
@keyframes kqbob{50%{transform:translateY(-8px) rotate(-4deg)}}
.empty h2{margin:0 0 4px;font-size:22px;font-weight:900}
.empty p{margin:0;color:var(--kq-sub);font-weight:700}

/* shop */
.lockban{display:flex;align-items:center;gap:14px;padding:14px 16px;margin-bottom:14px;border-color:color-mix(in srgb,var(--kq-warn) 40%,transparent)}
.lockban .em{font-size:30px}
.lockban h3{margin:0;font-size:16px;font-weight:900}
.lockban p{margin:2px 0 0;font-size:13px;color:var(--kq-sub);font-weight:700}
.rewards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,180px),1fr));gap:12px}
@container (max-width:480px){.rewards{grid-template-columns:1fr 1fr;gap:10px}.rbody{padding:10px 11px 12px}.rbody h3{font-size:14px}.btn{padding:11px 10px}.price{font-size:12.5px;padding:5px 9px}}
.reward{border-radius:24px;overflow:hidden;background:var(--kq-glass);border:1px solid var(--kq-line);display:flex;flex-direction:column;position:relative;transition:transform .25s cubic-bezier(.2,.9,.3,1),box-shadow .25s}
.reward:hover{transform:translateY(-3px);box-shadow:var(--kq-shadow)}
.media{position:relative;aspect-ratio:4/3;overflow:hidden;display:grid;place-items:center;
  background:radial-gradient(120% 90% at 30% 15%,color-mix(in srgb,var(--rc,var(--accent)) 55%,transparent),transparent 70%),linear-gradient(160deg,color-mix(in srgb,var(--rc,var(--accent)) 30%,var(--kq-bg)),var(--kq-bg))}
.media .mbg{position:absolute;inset:-12%;background-size:cover;background-position:center;filter:blur(22px) saturate(140%);opacity:.75;transform:scale(1.05)}
.media img{position:absolute;inset:0;width:100%;height:100%;display:block;object-fit:contain;padding:8px;filter:drop-shadow(0 10px 18px rgba(0,0,0,.35))}
.media.cover img{object-fit:cover;padding:0;filter:none}
.media .em{font-size:clamp(48px,14cqi,74px);filter:drop-shadow(0 12px 18px rgba(0,0,0,.35));transition:transform .4s cubic-bezier(.3,1.6,.5,1)}
.reward:hover .media .em{transform:scale(1.1) rotate(-6deg)}
.media::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 55%,rgba(0,0,0,.28));pointer-events:none}
.price{position:absolute;right:10px;top:10px;z-index:2;display:flex;align-items:center;gap:4px;padding:6px 11px;border-radius:99px;font-weight:900;font-size:14px;color:#1f1300;background:linear-gradient(135deg,#fde68a,#fbbf24);box-shadow:0 6px 16px -6px rgba(251,191,36,.8)}
.stockb{position:absolute;left:10px;top:10px;z-index:2;padding:5px 9px;border-radius:99px;font-size:11.5px;font-weight:900;background:rgba(0,0,0,.5);color:#fff;backdrop-filter:blur(8px)}
.rbody{padding:12px 14px 14px;display:flex;flex-direction:column;gap:8px;flex:1}
.rbody h3{margin:0;font-size:15.5px;font-weight:900;line-height:1.2}
.rbody p{margin:0;font-size:12.5px;color:var(--kq-sub);font-weight:600;line-height:1.3}
.rbody .sp{flex:1}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:12px 16px;border-radius:16px;font-weight:900;font-size:14.5px;
  background:var(--kq-glass2);border:1px solid var(--kq-line);transition:transform .15s,filter .2s,background .2s}
.btn:active{transform:scale(.96)}
.btn.primary{background:linear-gradient(135deg,var(--accent),color-mix(in srgb,var(--accent) 60%,#ec4899));border-color:transparent;color:#fff;box-shadow:0 10px 24px -12px var(--accent)}
.btn.ok{background:var(--kq-ok);color:#05261b;border-color:transparent}
.btn.danger{color:var(--kq-bad)}
.btn.small{padding:8px 12px;font-size:13px;border-radius:12px}
.btn[disabled]{opacity:.45;pointer-events:none;filter:grayscale(.4)}
.btn .ico{width:18px;height:18px}
.need{display:flex;flex-direction:column;gap:5px;font-size:12px;font-weight:800;color:var(--kq-sub)}
.reward.locked .media{filter:grayscale(.65) brightness(.8)}
.owned{display:flex;flex-direction:column;gap:8px}
.orow{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:18px}
.orow .oi{width:44px;height:44px;border-radius:14px;display:grid;place-items:center;font-size:24px;background:var(--kq-glass2);overflow:hidden;flex:none}
.orow .oi img{width:100%;height:100%;object-fit:cover}
.orow b{font-weight:850}
.orow small{display:block;color:var(--kq-sub);font-weight:700;font-size:12px}

/* trophies */
.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:6px}
.stat{padding:14px;text-align:center}
.stat .em{font-size:26px}
.stat b{display:block;font-size:24px;font-weight:900;margin-top:2px}
.stat small{font-size:12px;font-weight:800;color:var(--kq-sub)}
.lb{display:flex;flex-direction:column;gap:8px}
.lbrow{display:flex;align-items:center;gap:12px;padding:10px 14px;border-radius:18px}
.lbrow .pos{width:30px;font-size:20px;text-align:center;font-weight:900}
.lbrow .av{width:40px;height:40px;border-radius:14px;display:grid;place-items:center;font-size:22px;background:var(--c)}
.lbrow.me{border-color:color-mix(in srgb,var(--accent) 60%,transparent);background:color-mix(in srgb,var(--accent) 14%,var(--kq-glass))}
.hist{display:flex;flex-direction:column;gap:6px}
.hrow{display:flex;align-items:center;gap:12px;padding:9px 12px;border-radius:16px;background:var(--kq-glass);border:1px solid var(--kq-line)}
.hrow .hi{width:34px;height:34px;border-radius:12px;display:grid;place-items:center;font-size:17px;background:var(--kq-glass2);flex:none}
.hrow .ht{flex:1;min-width:0;font-weight:750;font-size:14px}
.hrow .ht small{display:block;color:var(--kq-sub);font-weight:700;font-size:12px}
.delta{font-weight:900;font-variant-numeric:tabular-nums}
.delta.plus{color:var(--kq-ok)}.delta.minus{color:var(--kq-bad)}

/* family */
.famhead{display:flex;align-items:center;gap:14px;padding:12px 16px;margin-bottom:16px}
.famhead h1{margin:0;font-size:clamp(20px,4.5cqi,28px);font-weight:900;letter-spacing:-.02em}
.kids{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:14px}
.kidtile{--accent:var(--c);padding:18px;border-radius:26px;text-align:left;display:flex;flex-direction:column;gap:12px;position:relative;overflow:hidden;transition:transform .25s cubic-bezier(.2,.9,.3,1)}
.kidtile:hover{transform:translateY(-4px)}
.kidtile:active{transform:scale(.97)}
.kidtile::before{content:"";position:absolute;inset:-40% -40% auto auto;width:80%;aspect-ratio:1;border-radius:50%;background:var(--c);filter:blur(50px);opacity:.35}
.kidtile .avatar{width:64px;font-size:36px}
.kidtile h2{margin:0;font-size:22px;font-weight:900}
.kidtile .kpts{font-weight:900;font-size:18px}
.kidtile .nexts{display:flex;flex-direction:column;gap:5px;font-size:13px;font-weight:750;color:var(--kq-sub)}
.kidtile .nexts span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

/* parent */
.pgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr));gap:14px;align-items:start}
.panel{padding:16px}
.panel>h2{margin:0 0 12px;font-size:16px;font-weight:900;display:flex;align-items:center;gap:8px}
.panel>h2 .sp{flex:1}
.prow{display:flex;align-items:center;gap:12px;padding:10px;border-radius:18px;background:var(--kq-glass);border:1px solid var(--kq-line)}
.prow+.prow{margin-top:8px}
.prow .pa{width:44px;height:44px;border-radius:15px;display:grid;place-items:center;font-size:24px;flex:none;background:var(--c,var(--kq-glass2));overflow:hidden}
.prow .pa img{width:100%;height:100%;object-fit:cover}
.prow .pt{flex:1;min-width:0}
.prow .pt b{display:block;font-weight:850;font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.prow .pt small{display:block;color:var(--kq-sub);font-weight:700;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.prow.click{cursor:pointer;transition:background .2s}
.prow.click:hover{background:var(--kq-glass2)}
.prow.off{opacity:.5}
.acts{display:flex;gap:6px;flex:none}
.sq{width:40px;height:40px;border-radius:13px;display:grid;place-items:center;background:var(--kq-glass2);border:1px solid var(--kq-line);font-weight:900;font-size:14px;transition:transform .15s}
.sq:active{transform:scale(.9)}
.sq.ok{background:var(--kq-ok);color:#05261b;border-color:transparent}
.sq.no{color:var(--kq-warn)}
.sq .ico{width:20px;height:20px}
.kidmini{display:flex;align-items:center;gap:12px;padding:12px;border-radius:20px;background:var(--kq-glass);border:1px solid var(--kq-line)}
.kidmini+.kidmini{margin-top:8px}
.kidmini .avatar{width:48px;border-radius:16px;font-size:26px}
.kidmini .ring{width:46px;height:46px}
.kidmini .ring::before{inset:5px}
.kidmini .ring span{font-size:11.5px}
.quick{display:flex;gap:5px;flex-wrap:wrap}
.addbtn{width:100%;margin-top:10px;border-style:dashed}
.twocol{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:14px}
.avs{display:flex}
.avs span{width:24px;height:24px;border-radius:9px;display:grid;place-items:center;font-size:13px;margin-left:-5px;border:2px solid var(--kq-bg)}
.avs span:first-child{margin-left:0}
.filters{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}

/* forms & modal */
.layer{position:absolute;inset:0;z-index:20;display:grid;place-items:center;padding:14px;background:rgba(6,5,20,.55);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);animation:kqfade .2s}
.full .layer{position:fixed}
@keyframes kqfade{from{opacity:0}}
.modal{container-type:inline-size;width:min(560px,100%);max-height:calc(100% - 8px);overflow:auto;border-radius:28px;padding:20px;background:color-mix(in srgb,var(--kq-bg) 86%,var(--accent) 14%);
  border:1px solid var(--kq-line);box-shadow:0 30px 80px -20px rgba(0,0,0,.7);animation:kqup .35s cubic-bezier(.2,.9,.3,1);user-select:text;-webkit-user-select:text}
.modal.narrow{width:min(380px,100%)}
@keyframes kqup{from{opacity:0;transform:translateY(24px) scale(.97)}}
.modal h2{margin:0;font-size:21px;font-weight:900}
.mhead{display:flex;align-items:center;gap:10px;margin-bottom:16px}
.field{display:flex;flex-direction:column;gap:6px;margin-bottom:14px}
.field>label,.lbl{font-size:12.5px;font-weight:900;color:var(--kq-sub);letter-spacing:.03em}
.inp{width:100%;padding:12px 14px;border-radius:14px;border:1px solid var(--kq-line);background:var(--kq-input);font-weight:700;font-size:15px;outline:none;transition:border-color .2s,box-shadow .2s}
.inp:focus{border-color:var(--accent);box-shadow:0 0 0 4px color-mix(in srgb,var(--accent) 25%,transparent)}
textarea.inp{min-height:64px;resize:vertical}
select.inp{appearance:none;-webkit-appearance:none;background-image:linear-gradient(45deg,transparent 50%,currentColor 50%),linear-gradient(135deg,currentColor 50%,transparent 50%);background-position:calc(100% - 18px) 55%,calc(100% - 13px) 55%;background-size:5px 5px;background-repeat:no-repeat}
select.inp option{color:#111;background:#fff}
.seg{display:flex;flex-wrap:wrap;gap:6px}
.seg button{padding:9px 13px;border-radius:12px;font-weight:850;font-size:13.5px;background:var(--kq-glass);border:1px solid var(--kq-line);color:var(--kq-sub);transition:all .15s}
.seg button.on{background:var(--accent);border-color:transparent;color:#fff;box-shadow:0 6px 16px -8px var(--accent)}
.seg.kids button{display:inline-flex;align-items:center;gap:6px}
.emojis{display:grid;grid-template-columns:repeat(auto-fill,minmax(42px,1fr));gap:6px;max-height:198px;overflow:auto;padding:2px}
.emojis button{height:42px;border-radius:12px;font-size:22px;background:var(--kq-glass);border:1px solid transparent;transition:transform .12s}
.emojis button:active{transform:scale(.88)}
.emojis button.on{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 25%,transparent)}
.colors{display:flex;gap:8px;flex-wrap:wrap}
.colors button{width:34px;height:34px;border-radius:12px;background:var(--c);border:3px solid transparent;transition:transform .12s}
.colors button.on{border-color:var(--kq-text);transform:scale(1.08)}
.stepper{display:flex;align-items:center;gap:8px}
.stepper .inp{text-align:center;max-width:110px;font-size:18px;font-weight:900}
.toggle{display:flex;align-items:center;gap:12px;padding:10px 2px;cursor:pointer;font-weight:750;font-size:14.5px}
.toggle input{display:none}
.toggle .sw{width:46px;height:28px;border-radius:99px;background:var(--kq-glass3);border:1px solid var(--kq-line);position:relative;flex:none;transition:background .2s}
.toggle .sw::after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.3);transition:transform .25s cubic-bezier(.3,1.4,.5,1)}
.toggle input:checked+.sw{background:var(--accent)}
.toggle input:checked+.sw::after{transform:translateX(18px)}
.toggle small{display:block;color:var(--kq-sub);font-size:12px;font-weight:650}
details.adv{border-top:1px solid var(--kq-line);margin-top:6px;padding-top:6px}
details.adv summary{cursor:pointer;font-weight:900;font-size:14px;padding:8px 0;color:var(--kq-sub);list-style:none}
details.adv summary::before{content:"▸ ";display:inline-block;transition:transform .2s}
details.adv[open] summary::before{transform:rotate(90deg)}
.mfoot{display:flex;gap:8px;margin-top:18px;align-items:center}
.mfoot .sp{flex:1}
.cols2{display:grid;grid-template-columns:1fr 1fr;gap:12px}
@container (max-width:420px){.cols2{grid-template-columns:1fr}}
.upl{display:grid;grid-template-columns:minmax(0,190px) 1fr;gap:14px;align-items:center}
@container (max-width:460px){.upl{grid-template-columns:1fr}}
.upl .reward{pointer-events:none}
.upl .reward:hover{transform:none;box-shadow:none}
.code{position:relative;margin:8px 0 0;padding:14px 16px;border-radius:16px;background:rgba(0,0,0,.35);border:1px solid var(--kq-line);font:600 12.5px/1.55 ui-monospace,SFMono-Regular,Menlo,monospace;white-space:pre;overflow:auto;color:#e9e7ff;user-select:text;-webkit-user-select:text;max-height:280px}
.light .code{background:#1d1748}
.dcard{padding:16px}
.dcard h3{margin:0;font-size:16px;font-weight:900}
.dcard p{margin:4px 0 0;font-size:13px;color:var(--kq-sub);font-weight:650}
.dcard .row{align-items:flex-start}

/* pin */
.pin{text-align:center}
.pin .dots{display:flex;justify-content:center;gap:12px;margin:18px 0 8px}
.pin .dots i{width:16px;height:16px;border-radius:50%;border:2px solid var(--kq-sub);transition:all .2s}
.pin .dots i.on{background:var(--accent);border-color:var(--accent);transform:scale(1.15)}
.pin .dots.shake{animation:kqshake .45s}
@keyframes kqshake{20%,60%{transform:translateX(-10px)}40%,80%{transform:translateX(10px)}}
.pin .err{min-height:20px;color:var(--kq-bad);font-weight:800;font-size:13px}
.pad{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:10px}
.pad button{height:62px;border-radius:20px;font-size:24px;font-weight:900;background:var(--kq-glass2);border:1px solid var(--kq-line);transition:transform .1s,background .2s}
.pad button:active{transform:scale(.92);background:var(--kq-glass3)}
.pad .ico{width:24px;height:24px;margin:auto}

/* celebration */
.cele{text-align:center;padding:10px 4px}
.cele .big{font-size:84px;line-height:1;animation:kqcele 1s cubic-bezier(.3,1.6,.5,1)}
.cele .big img{width:150px;height:150px;object-fit:contain;border-radius:24px}
@keyframes kqcele{from{transform:scale(.2) rotate(-30deg);opacity:0}}
.cele h2{font-size:28px;margin:10px 0 6px}
.cele p{margin:0 0 16px;color:var(--kq-sub);font-weight:750}
.fly{position:absolute;z-index:30;pointer-events:none;font-weight:900;font-size:22px;color:var(--kq-gold);text-shadow:0 2px 10px rgba(0,0,0,.5);animation:kqfly 1.1s cubic-bezier(.2,.8,.3,1) forwards}
@keyframes kqfly{to{transform:translateY(-70px) scale(1.3);opacity:0}}
canvas.confetti{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:40}
.full canvas.confetti{position:fixed}
.toast{position:absolute;left:50%;bottom:18px;transform:translateX(-50%);z-index:50;padding:12px 18px;border-radius:16px;font-weight:850;font-size:14px;
  background:color-mix(in srgb,var(--kq-bg) 70%,#000);color:#fff;border:1px solid var(--kq-line);box-shadow:var(--kq-shadow);animation:kqtoast 3s forwards;white-space:nowrap;max-width:92%;overflow:hidden;text-overflow:ellipsis}
.full .toast{position:fixed}
.toast.err{background:color-mix(in srgb,var(--kq-bad) 85%,#000)}
@keyframes kqtoast{0%{opacity:0;transform:translate(-50%,10px)}8%,85%{opacity:1;transform:translate(-50%,0)}100%{opacity:0}}
.setup{padding:30px 20px;text-align:center}
.setup h2{margin:12px 0 6px;font-weight:900}
.setup p{margin:0;color:var(--kq-sub);font-weight:700}
.kq.portal{position:fixed;inset:0;z-index:9999;pointer-events:none;background:transparent;padding:0;border-radius:0;min-height:0;overflow:visible;container-type:normal;user-select:none}
.portal .layer{position:fixed;pointer-events:auto;padding:max(14px,env(safe-area-inset-top)) 14px max(14px,env(safe-area-inset-bottom))}
.portal .toast,.portal canvas.confetti,.portal .fly{position:fixed}
.portal .toast{bottom:max(22px,env(safe-area-inset-bottom))}

/* v1.1: icons, grades, timers, reward effects */
ha-icon{--mdc-icon-size:1em;width:1em;height:1em;display:inline-flex;align-items:center;justify-content:center;vertical-align:-.12em}
.ti ha-icon{color:var(--accent)}
.esearch{margin-bottom:8px;padding:10px 14px}
.ehint{grid-column:1/-1;margin:4px 2px;font-size:13px;font-weight:650;line-height:1.35}
.emojis button ha-icon{font-size:22px}
.hint{display:block;margin-top:6px;font-size:12px;font-weight:650;line-height:1.35}
.grades{display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin-top:4px}
.gcell{display:flex;flex-direction:column;gap:4px;font-size:11.5px;font-weight:900;color:var(--kq-sub);text-align:center}
.gcell .inp{padding:10px 4px;text-align:center}
@container (max-width:420px){.grades{grid-template-columns:repeat(3,1fr)}}
.gpick{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.gpick button{display:flex;flex-direction:column;align-items:center;gap:2px;padding:12px 6px;border-radius:18px;background:var(--kq-glass2);border:1px solid var(--kq-line);transition:transform .12s}
.gpick button:active{transform:scale(.94)}
.gpick b{font-size:28px;font-weight:900;line-height:1}
.gpick small{font-size:11.5px;font-weight:800;color:var(--kq-sub)}
.gpick span{font-size:13px;font-weight:900;color:var(--kq-faint)}
.gpick span.plus{color:var(--kq-gold)}
.timers{display:flex;flex-direction:column;gap:8px;margin-bottom:14px}
.timerban{display:flex;align-items:center;gap:12px;padding:12px 16px;border-color:color-mix(in srgb,var(--kq-ok) 45%,transparent);background:color-mix(in srgb,var(--kq-ok) 12%,var(--kq-glass))}
.timerban .em{font-size:28px}
.timerban b{display:block;font-weight:900}
.timerban small{display:block;color:var(--kq-sub);font-weight:700;font-size:12px}
.tleft{font-weight:900;font-size:16px;color:var(--kq-ok);white-space:nowrap;font-variant-numeric:tabular-nums}
.actbox{padding:12px;border-radius:18px;background:var(--kq-glass);border:1px solid var(--kq-line)}
.media.fx-float img,.media.fx-float .em,.big.fx-float,.avatar.fx-float .avi{animation:kqfx-float 3.2s ease-in-out infinite}
.media.fx-wiggle img,.media.fx-wiggle .em,.big.fx-wiggle,.avatar.fx-wiggle .avi{animation:kqfx-wiggle 2.4s ease-in-out infinite;transform-origin:50% 80%}
.media.fx-pulse img,.media.fx-pulse .em,.big.fx-pulse,.avatar.fx-pulse .avi{animation:kqfx-pulse 1.8s ease-in-out infinite}
.media.fx-spin img,.media.fx-spin .em,.big.fx-spin,.avatar.fx-spin .avi{animation:kqfx-spin 6s linear infinite}
.media.fx-sparkle img,.media.fx-sparkle .em,.big.fx-sparkle,.avatar.fx-sparkle .avi{animation:kqfx-glow 2.2s ease-in-out infinite}
.media.fx-sparkle::before{content:"✦ ✧ ✦";position:absolute;inset:0;z-index:1;pointer-events:none;display:flex;align-items:flex-start;justify-content:space-around;padding-top:18%;font-size:18px;color:#fff8d6;text-shadow:0 0 10px #fde68a;letter-spacing:40px;animation:kqfx-twinkle 1.6s ease-in-out infinite}
@keyframes kqfx-float{50%{transform:translateY(-8%)}}
@keyframes kqfx-wiggle{0%,60%,100%{transform:rotate(0)}70%{transform:rotate(-9deg)}80%{transform:rotate(8deg)}90%{transform:rotate(-4deg)}}
@keyframes kqfx-pulse{50%{transform:scale(1.08)}}
@keyframes kqfx-spin{to{transform:rotate(360deg)}}
@keyframes kqfx-glow{50%{filter:drop-shadow(0 0 14px rgba(253,230,138,.9)) brightness(1.08)}}
@keyframes kqfx-twinkle{0%,100%{opacity:.2;transform:scale(.8)}50%{opacity:1;transform:scale(1.1)}}

/* v1.1: phones and tablets */
.kq,.kq button,.kq .inp{touch-action:manipulation}
.logo,.avatar,.check,.kidtile,.reward{-webkit-touch-callout:none}
.tabs{position:sticky;top:8px;z-index:6;background:color-mix(in srgb,var(--kq-bg) 72%,transparent)}
.full .tabs{top:max(8px,env(safe-area-inset-top))}
.kq.full{padding-left:max(clamp(12px,2.6cqi,24px),env(safe-area-inset-left));padding-right:max(clamp(12px,2.6cqi,24px),env(safe-area-inset-right));padding-bottom:max(20px,env(safe-area-inset-bottom))}
.ptabs{scroll-snap-type:x proximity;-webkit-mask-image:linear-gradient(90deg,#000 88%,transparent);mask-image:linear-gradient(90deg,#000 88%,transparent)}
.ptabs .tab{scroll-snap-align:start}
@media (hover:none){
  .reward:hover,.kidtile:hover{transform:none;box-shadow:none}
  .check:hover .ico{opacity:0;transform:scale(.4)}
  .reward:hover .media .em{transform:none}
}
@media (pointer:coarse){
  .inp,select.inp{font-size:16px}
  .sq{width:46px;height:46px}
  .iconbtn{width:46px;height:46px}
  .seg button{min-height:42px;padding:10px 14px}
  .emojis{grid-template-columns:repeat(auto-fill,minmax(48px,1fr))}
  .emojis button{height:48px;font-size:24px}
  .btn.small{min-height:40px;padding:9px 13px}
  .toggle{min-height:48px}
  .tab{min-height:46px}
}
@media (max-width:600px){
  .portal .layer{place-items:end center;padding:0}
  .portal .modal{width:100%;max-height:92dvh;border-radius:28px 28px 0 0;padding:14px 16px max(18px,env(safe-area-inset-bottom));animation:kqsheet .32s cubic-bezier(.2,.9,.3,1)}
  .portal .modal::before{content:"";display:block;width:44px;height:5px;border-radius:99px;background:var(--kq-faint);margin:0 auto 12px;opacity:.6}
  .portal .modal.narrow{width:100%}
  .pad button{height:66px}
}
@keyframes kqsheet{from{transform:translateY(100%)}}
@container (min-width:760px){
  .task{padding:14px}
  .task .ti{width:60px;height:60px;font-size:34px}
  .task h3{font-size:17.5px}
  .check{width:64px;height:64px}
  .tab{font-size:16px;padding:13px 10px}
}
@container (max-width:520px){
  .task{gap:11px;padding:10px}
  .task .ti{width:48px;height:48px;font-size:27px;border-radius:16px}
  .check{width:54px;height:54px}
  .prog{padding:12px 14px;gap:12px}
  .ring{width:56px;height:56px}
  .tab{font-size:14px;padding:10px 6px;gap:6px}
  .stats{gap:8px}.stat{padding:12px 6px}.stat b{font-size:21px}
  .prow{padding:8px;gap:10px}
  .prow .pa{width:40px;height:40px;font-size:22px}
  .ptabs .tab span.ico+*{display:inline}
  .famhead{padding:10px 12px}
}

/* v1.2: currency picker, rating levels, more reward animations */
.curbtn{display:flex;align-items:center;gap:12px;width:100%;padding:10px 14px;border-radius:16px;background:var(--kq-input);border:1px solid var(--kq-line);text-align:left}
.curbtn .curic{font-size:30px;width:44px;height:44px;display:grid;place-items:center;border-radius:14px;background:var(--kq-glass2)}
.curbtn b{display:block;font-weight:900;font-size:16px}
.curbtn small{display:block;color:var(--kq-sub);font-weight:700;font-size:12px}
.curbtn .ico{width:18px;height:18px;opacity:.6}
.curpre{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px}
.curpre button{display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 6px;border-radius:16px;background:var(--kq-glass);border:1px solid var(--kq-line);font-weight:850;font-size:13px}
.curpre button span{font-size:28px}
.curpre button.on{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 25%,transparent)}
.curprev{display:flex;align-items:center;justify-content:center;gap:8px;margin-top:4px;padding:10px;border-radius:999px;background:var(--kq-glass2);font-weight:900;font-size:18px}
.curprev span{font-size:24px}
.grades.stars{grid-template-columns:repeat(5,1fr)}
.grades.stars .gcell span{color:var(--kq-gold);letter-spacing:-1px}
.levels{display:flex;flex-direction:column;gap:8px}
.lvrow{display:flex;align-items:center;gap:8px}
.lvrow .lvb{width:76px;flex:none;text-align:center}
.plusl{font-weight:900;color:var(--kq-gold)}
.gpick.stars{grid-template-columns:1fr}
.gpick.stars button,.gpick.custom button{flex-direction:row;justify-content:space-between;padding:12px 16px}
.gpick.stars b{font-size:22px;color:var(--kq-gold);letter-spacing:1px}
.gpick.custom{grid-template-columns:1fr}
.gpick.custom b{font-size:17px;text-align:left}
.media[class*="fx-"] img,.media[class*="fx-"] .em{will-change:transform}
.media.fx-bounce img,.media.fx-bounce .em,.big.fx-bounce,.avatar.fx-bounce .avi{animation:kqfx-bounce 1.6s cubic-bezier(.3,0,.3,1) infinite}
.media.fx-swing img,.media.fx-swing .em,.big.fx-swing,.avatar.fx-swing .avi{animation:kqfx-swing 2.6s ease-in-out infinite;transform-origin:50% 0}
.media.fx-shake img,.media.fx-shake .em,.big.fx-shake,.avatar.fx-shake .avi{animation:kqfx-shake 2.8s linear infinite}
.media.fx-jelly img,.media.fx-jelly .em,.big.fx-jelly,.avatar.fx-jelly .avi{animation:kqfx-jelly 2.2s ease-in-out infinite}
.media.fx-tada img,.media.fx-tada .em,.big.fx-tada,.avatar.fx-tada .avi{animation:kqfx-tada 2.6s ease-in-out infinite}
.media.fx-heartbeat img,.media.fx-heartbeat .em,.big.fx-heartbeat,.avatar.fx-heartbeat .avi{animation:kqfx-heart 1.5s ease-in-out infinite}
.media.fx-zoom img,.media.fx-zoom .em,.big.fx-zoom,.avatar.fx-zoom .avi{animation:kqfx-zoom 3.4s ease-in-out infinite}
.media.fx-flip img,.media.fx-flip .em,.big.fx-flip,.avatar.fx-flip .avi{animation:kqfx-flip 3.6s ease-in-out infinite}
.media.fx-rocket img,.media.fx-rocket .em,.big.fx-rocket,.avatar.fx-rocket .avi{animation:kqfx-rocket 3s ease-in infinite}
.media.fx-glow img,.media.fx-glow .em,.big.fx-glow,.avatar.fx-glow .avi{animation:kqfx-glow2 2.4s ease-in-out infinite}
.media.fx-rainbow img,.media.fx-rainbow .em,.big.fx-rainbow,.avatar.fx-rainbow .avi{animation:kqfx-rainbow 4s linear infinite}
.media.fx-rainbow .mbg{animation:kqfx-rainbow 4s linear infinite}
.media.fx-shine::before{content:"";position:absolute;inset:0;z-index:2;pointer-events:none;background:linear-gradient(105deg,transparent 35%,rgba(255,255,255,.55) 50%,transparent 65%);transform:translateX(-120%);animation:kqfx-shine 2.8s ease-in-out infinite}
@keyframes kqfx-bounce{0%,100%{transform:translateY(0) scale(1,1)}40%{transform:translateY(-16%) scale(.96,1.04)}55%{transform:translateY(0) scale(1.06,.94)}65%{transform:translateY(-4%)}}
@keyframes kqfx-swing{0%,100%{transform:rotate(-8deg)}50%{transform:rotate(8deg)}}
@keyframes kqfx-shake{0%,70%,100%{transform:translateX(0)}72%,76%,80%,84%{transform:translateX(-4%)}74%,78%,82%,86%{transform:translateX(4%)}}
@keyframes kqfx-jelly{0%,100%{transform:scale(1,1)}25%{transform:scale(1.12,.88)}40%{transform:scale(.9,1.1)}55%{transform:scale(1.05,.95)}70%{transform:scale(.98,1.02)}}
@keyframes kqfx-tada{0%,55%,100%{transform:scale(1) rotate(0)}10%,15%{transform:scale(.9) rotate(-4deg)}20%,30%,40%{transform:scale(1.12) rotate(4deg)}25%,35%,45%{transform:scale(1.12) rotate(-4deg)}}
@keyframes kqfx-heart{0%,40%,100%{transform:scale(1)}10%,30%{transform:scale(1.14)}20%{transform:scale(1.02)}}
@keyframes kqfx-zoom{0%,100%{transform:scale(.92)}50%{transform:scale(1.12)}}
@keyframes kqfx-flip{0%,35%{transform:perspective(400px) rotateY(0)}65%,100%{transform:perspective(400px) rotateY(360deg)}}
@keyframes kqfx-rocket{0%{transform:translateY(8%)}70%{transform:translateY(-6%)}85%{transform:translateY(-60%);opacity:0}86%{transform:translateY(60%);opacity:0}100%{transform:translateY(8%);opacity:1}}
@keyframes kqfx-glow2{0%,100%{filter:drop-shadow(0 0 0 rgba(167,139,250,0))}50%{filter:drop-shadow(0 0 18px rgba(167,139,250,.95)) drop-shadow(0 0 30px rgba(236,72,153,.6))}}
@keyframes kqfx-rainbow{to{filter:hue-rotate(360deg)}}
@keyframes kqfx-shine{0%,40%{transform:translateX(-120%)}80%,100%{transform:translateX(120%)}}

/* v1.3: streak, delivery, parent names, avatar fx */
.avatar .avi{display:inline-block;line-height:1}
.chip.fire{color:#fb923c;background:color-mix(in srgb,#fb923c 16%,transparent)}
.streakbar{display:flex;align-items:center;gap:12px;padding:12px 16px;margin-bottom:14px;border-color:color-mix(in srgb,#fb923c 40%,transparent);background:linear-gradient(100deg,color-mix(in srgb,#fb923c 16%,var(--kq-glass)),var(--kq-glass))}
.streakbar .flame{font-size:30px;animation:kqfx-heart 1.6s ease-in-out infinite;filter:drop-shadow(0 4px 10px rgba(251,146,60,.6))}
.streakbar b{display:block;font-weight:900;font-size:14.5px;line-height:1.25}
.streakbar .dots{display:flex;gap:6px;margin-top:7px;flex-wrap:wrap}
.streakbar .dots i{width:22px;height:8px;border-radius:99px;background:var(--kq-glass3)}
.streakbar .dots i.on{background:linear-gradient(90deg,#fbbf24,#fb923c);box-shadow:0 0 10px rgba(251,146,60,.7)}
.streakbar .snum{font-size:26px;font-weight:900;color:#fb923c;font-variant-numeric:tabular-nums}
.streakbar.safe{border-color:color-mix(in srgb,var(--kq-ok) 50%,transparent);background:linear-gradient(100deg,color-mix(in srgb,var(--kq-ok) 16%,var(--kq-glass)),var(--kq-glass))}
.howprev{display:flex;gap:10px;align-items:flex-start;margin-top:12px;padding:10px 12px;border-radius:14px;background:var(--kq-glass2);font-weight:750;font-size:13.5px;line-height:1.4}
.howprev small{display:block;font-size:11.5px;font-weight:900;color:var(--kq-sub);letter-spacing:.03em}
.howbox{margin:0 0 14px;padding:12px 14px;border-radius:16px;background:var(--kq-glass2);border:1px solid var(--kq-line);font-weight:750;font-size:14px;line-height:1.4;text-align:left}
.howbox b{display:block;font-size:12px;font-weight:900;color:var(--kq-sub);letter-spacing:.03em;margin-bottom:3px}
.note{display:block;margin-top:4px;color:var(--kq-sub);font-weight:700}
.cele p .note{margin-top:8px}
.pnames{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.prow .pt .old{color:var(--kq-warn);font-weight:850}

/* v1.4: counter tiles, cooldown, later today */
.rounds{display:flex;align-items:center;gap:6px;margin-top:8px;flex-wrap:wrap}
.rounds b{font-size:12.5px;font-weight:900;color:var(--kq-sub);margin-right:2px;font-variant-numeric:tabular-nums}
.rd{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:900;border:2px dashed color-mix(in srgb,var(--accent) 55%,transparent);background:transparent;color:#05261b}
.rd.done{border:0;background:var(--kq-ok);box-shadow:0 4px 10px -4px var(--kq-ok)}
.rd.pending{border:0;background:color-mix(in srgb,var(--kq-warn) 85%,#000);font-size:11px}
button.rd{cursor:pointer}
.check .cnt{position:absolute;right:-4px;bottom:-4px;min-width:22px;height:22px;padding:0 5px;border-radius:99px;background:var(--accent);color:#fff;font-size:12px;font-weight:900;display:grid;place-items:center;box-shadow:0 0 0 3px var(--kq-bg)}
.check.wait{border-style:dashed;border-color:var(--kq-faint);color:var(--kq-sub);cursor:not-allowed}
.check.wait .ico{opacity:.8;transform:none;width:26px;height:26px}
.task.cooling{opacity:.75}
.later{margin-top:16px;padding:12px 14px}
.later b{display:block;font-size:13px;font-weight:900;color:var(--kq-sub);letter-spacing:.04em;text-transform:uppercase;margin-bottom:8px}
.laterlist{display:flex;flex-wrap:wrap;gap:6px}
.laterlist .chip{font-size:13px;padding:5px 11px;color:var(--kq-text);background:var(--kq-glass2)}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}}
`;
