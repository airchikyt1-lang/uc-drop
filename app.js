(() => {
  "use strict";
  const el = (id) => document.getElementById(id);
  const api = window.UCDrop;
  if (!api?.packages?.length) {
    el("promoMsg").textContent = "Не удалось загрузить каталог. Обнови страницу.";
    return;
  }
  const svgNs = "http://www.w3.org/2000/svg";
  function node(tag, name, value) {
    const n = document.createElement(tag);
    if (name) n.className = name;
    if (value !== undefined) n.textContent = value;
    return n;
  }
  function svg(tag, attrs, value) {
    const n = document.createElementNS(svgNs, tag);
    for (const [k,v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    if (value !== undefined) n.textContent = value;
    return n;
  }
  function icon(id) {
    const n = svg("svg", {class:"icon", "aria-hidden":"true", focusable:"false"});
    n.append(svg("use", {href:"#i-" + id}));
    return n;
  }
  const fmt0 = new Intl.NumberFormat("ru-RU", {style:"currency",currency:"RUB",minimumFractionDigits:0,maximumFractionDigits:0});
  const fmt2 = new Intl.NumberFormat("ru-RU", {style:"currency",currency:"RUB",minimumFractionDigits:2,maximumFractionDigits:2});
  const num = new Intl.NumberFormat("ru-RU");
  const rub = (kop) => (kop % 100 ? fmt2 : fmt0).format(kop / 100);
  const uc = (n) => num.format(n) + " UC";
  const dt = new Intl.DateTimeFormat("ru-RU", {dateStyle:"short", timeStyle:"short"});
  let selected = api.packages[0].id, code = "", locked = false, byUnit = false;
  const cards = new Map();
  function ticketArt(level) {
    const art = svg("svg", {class:"pack-art", viewBox:"0 0 94 44", "aria-hidden":"true", focusable:"false"});
    const cut = "M4 0h46l4 4v5c-3 1-3 4 0 5v6l-4 4H4l-4-4v-5c3-1 3-4 0-5V4z";
    const count = level < 2 ? 1 : (level < 4 ? 2 : 3);
    const group = svg("g",{transform:"translate(4 13) rotate(-8 27 12)"});
    for (let i=count-1;i>=1;i--) {
      group.append(svg("path",{d:cut,transform:"translate("+i*7+" "+(-i*3)+")",fill:i===1?"#6f613e":"#4d4a36",stroke:"currentColor","stroke-width":"1.3"}));
    }
    group.append(svg("path",{d:cut,fill:"#282b20",stroke:"currentColor","stroke-width":"1.65"}));
    group.append(svg("path",{d:"M4.6 6 7.8 3.5h29.5v17H7.8L4.6 18",fill:"none",stroke:"currentColor","stroke-width":".7",opacity:".8"}));
    group.append(svg("path",{d:"M41 3v18",fill:"none",stroke:"currentColor","stroke-width":".9","stroke-dasharray":"2 2"}));
    group.append(svg("path",{d:"M45 6.5v11m2.8-11v11m2-11v11",fill:"none",stroke:"currentColor","stroke-width":"1",opacity:".7"}));
    group.append(svg("text",{x:"20.8",y:"16.6","font-family":"system-ui,sans-serif","font-size":"12.3","font-weight":"900","letter-spacing":"-.65","text-anchor":"middle",fill:"currentColor"},"UC"));
    art.append(group);
    return art;
  }
  api.packages.forEach((p,index) => {
    const b = node("button","pack"); b.type="button";
    const id = node("span","pack-code","UC / "+String(index+1).padStart(2,"0"));
    id.setAttribute("aria-hidden","true");
    const mark = node("span","pack-mark"); mark.setAttribute("aria-hidden","true"); mark.append(icon("check"));
    const amount = node("span","pack-value",num.format(p.uc)+" "); amount.append(node("span","pack-unit","UC"));
    const price = node("span","pack-price"), money = node("span"), unit = node("small");
    price.append(money, unit); b.append(id, mark, ticketArt(index), amount, price);
    b.addEventListener("click", () => select(p.id));
    cards.set(p.id,{b,money,unit}); el("packs").append(b);
  });
  const quote = () => api.getQuote(selected,code);
  function unlock() {
    locked = false;
    el("confirmed").hidden = true;
    el("confirmed").textContent = "";
  }
  function budgetHint() {
    el("budgetMsg").className = "status";
    el("budgetMsg").textContent = "Найдём самый большой пакет, который укладывается в сумму.";
    el("budget").removeAttribute("aria-invalid");
  }
  // The comparison has its own choices; browsing it never changes the receipt.
  const sides=["A","B"];
  const cmpIds={A:api.packages[1].id,B:api.packages[2].id};
  const cmpFields={};
  for (const side of sides) {
    const field=el("cmp"+side), use=el("cmpUse"+side);
    cmpFields[side]={field,use,total:el("cmpTotal"+side),unit:el("cmpUnit"+side)};
    for(const pack of api.packages){
      const o=node("option","",uc(pack.uc)); o.value=pack.id; field.append(o);
    }
    field.value=cmpIds[side];
    field.addEventListener("change",()=>{
      const next=field.value,other=side==="A"?"B":"A";
      // Choosing the opposite package swaps the two, never yielding a duplicate.
      if(next===cmpIds[other]) cmpIds[other]=cmpIds[side];
      cmpIds[side]=next; comparison();
    });
    use.addEventListener("click",()=>{
      select(cmpIds[side]); el("quote-title").focus({preventScroll:true});
      el("quote").scrollIntoView({block:"start"});
    });
  }
  function comparison(){
    const qs=sides.map(side=>api.getQuote(cmpIds[side],code));
    qs.forEach((q,i)=>{
      const item=cmpFields[sides[i]];
      item.field.value=q.packageId;
      item.total.textContent=rub(q.totalKop);
      item.unit.textContent=rub(Math.round(q.totalKop*100/q.uc));
      item.use.setAttribute("aria-label","В калькулятор: "+uc(q.uc));
    });
    const [small,big]=qs.slice().sort((a,b)=>a.uc-b.uc);
    const cmp=small.totalKop*big.uc-big.totalKop*small.uc;
    const better=cmp>0?big:small;
    const delta="Ещё "+uc(big.uc-small.uc)+" за "+rub(big.totalKop-small.totalKop);
    const summary=cmp===0?"У обоих пакетов одинаковая цена за 100 UC.":"Если важна цена за 100 UC, выгоднее пакет "+uc(better.uc)+".";
    if(el("cmpDelta").textContent!==delta) el("cmpDelta").textContent=delta;
    if(el("cmpSummary").textContent!==summary) el("cmpSummary").textContent=summary;
    el("cmpPromo").textContent=code?"Цены тестовые, учтена скидка DROP10.":"Цены тестовые, без промокода.";
  }
  el("compare").hidden=false; el("compareJump").hidden=false;
  function render() {
    comparison();
    const q = quote();
    el("amount").textContent = uc(q.uc); el("base").textContent = rub(q.priceKop);
    el("discount").textContent = q.discountKop ? "−" + rub(q.discountKop) : rub(0);
    el("total").textContent = rub(q.totalKop); el("orderBtn").disabled = locked;
    el("jumpPack").textContent = "· " + uc(q.uc) + " за " + rub(q.totalKop);
    el("viewPackage").setAttribute("aria-pressed", String(!byUnit));
    el("viewUnit").setAttribute("aria-pressed", String(byUnit));
    api.packages.forEach((p) => {
      const c = cards.get(p.id), total = api.getQuote(p.id,code).totalKop;
      const price = byUnit ? Math.round(total*100 / p.uc) : total;
      c.b.setAttribute("aria-pressed", String(p.id===selected));
      c.b.setAttribute("aria-label","Выбрать "+uc(p.uc)+" за "+rub(total)+(byUnit?", "+rub(price)+" за 100 UC":""));
      c.money.textContent = rub(price); c.unit.textContent = byUnit ? "за 100 UC" : "за пакет";
    });
  }
  function select(id, resetBudget=true) {
    selected = id; unlock(); render();
    if (resetBudget) budgetHint();
  }
  for (const [id,v] of [["viewPackage",false],["viewUnit",true]]) {
    el(id).addEventListener("click", () => {
      byUnit = v; render();
      el("viewStatus").textContent = v ? "Цены показаны за 100 UC." : "Цены показаны за целый пакет.";
    });
  }
  function promo() {
    const x = api.getQuote(selected,el("promo").value.trim()), before = code;
    code = x.promoStatus === "applied" ? x.promoCode : "";
    if (code!==before) budgetHint();
    unlock(); render();
    const m = el("promoMsg");
    const invalid = x.promoStatus==="invalid";
    m.className = "status"+(invalid?" err":code?" good":"");
    if (invalid) el("promo").setAttribute("aria-invalid","true"); else el("promo").removeAttribute("aria-invalid");
    m.textContent = code ? "DROP10 применён: демо-скидка 10%." : invalid ? "Такого демо-кода нет. Скидка не применена." : "Промокод не применён.";
  }
  el("promoForm").addEventListener("submit", (ev) => { ev.preventDefault(); promo(); });
  el("quickPromo").addEventListener("click", () => { el("promo").value="DROP10"; promo(); });
  el("promo").addEventListener("input", () => {
    if (code) { code=""; unlock(); render(); budgetHint(); }
    el("promo").removeAttribute("aria-invalid"); el("promoMsg").className="status";
    el("promoMsg").textContent=el("promo").value.trim()?"Чтобы проверить код, нажми «Применить».":"";
  });
  el("budget").addEventListener("input", budgetHint);
  el("budgetForm").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const raw = el("budget").value.trim().replace(/\s/g,"").replace(",",".");
    const m = el("budgetMsg"), invalid = !/^\d{1,8}(\.\d{1,2})?$/.test(raw) || Number(raw)<=0;
    if (invalid) {
      m.className="status err"; el("budget").setAttribute("aria-invalid","true");
      m.textContent="Введи положительную сумму, например 500 или 500,50."; return;
    }
    el("budget").removeAttribute("aria-invalid");
    const k = Math.round(Number(raw)*100), match = api.packages.map((p)=>api.getQuote(p.id,code)).filter((q)=>q.totalKop<=k).sort((a,b)=>b.uc-a.uc)[0];
    if (!match) {m.className="status"; m.textContent="На этот бюджет тестовых пакетов нет."; return;}
    select(match.packageId,false); m.className="status good";
    m.textContent="Подобран пакет "+uc(match.uc)+" за "+rub(match.totalKop)+". Остаток бюджета: "+rub(k-match.totalKop)+".";
  });
  function history() {
    const list=api.listOrders(), records=el("records");
    records.replaceChildren(); el("histEmpty").hidden=!!list.length; el("clearBtn").hidden=!list.length;
    for (const o of list) {
      const li=node("li"), group=node("div"), when=new Date(o.createdAt), valid=Number.isFinite(+when);
      const time=node("time","",valid?dt.format(when):"Тестовый заказ");
      if (valid) time.dateTime = when.toISOString();
      group.append(node("strong","",uc(o.uc)),time); li.append(group,node("b","",rub(o.totalKop))); records.append(li);
    }
  }
  el("orderBtn").addEventListener("click", () => {
    if (locked) return;
    const message = el("confirmed");
    try {
      const o=api.addOrder(selected,code); locked=true; el("orderBtn").disabled=true;
      message.hidden=false; message.textContent="Демо-заказ создан: "+uc(o.uc)+" за "+rub(o.totalKop)+". Оплаты не было. Чтобы повторить, выбери пакет ещё раз.";
      el("historyMsg").textContent=""; history();
    } catch { message.hidden=false; message.textContent="Не удалось создать демо-заказ в этом браузере."; }
  });
  el("clearBtn").addEventListener("click", () => { el("clearActions").hidden=false; el("cancelClear").focus(); });
  el("cancelClear").addEventListener("click", () => { el("clearActions").hidden=true; el("clearBtn").focus(); });
  el("yesClear").addEventListener("click", () => {
    api.clearOrders(); el("clearActions").hidden=true; unlock(); render(); history();
    const msg=el("historyMsg"); msg.textContent="Демо-история очищена.";
    el("hist-title").setAttribute("tabindex","-1"); el("hist-title").focus({preventScroll:true});
  });
  window.addEventListener("storage", (ev) => { if (!ev.key || ev.key==="uc-drop:demo-orders:v1") history(); });
  if ("IntersectionObserver" in window && window.matchMedia("(prefers-reduced-motion:no-preference)").matches){
    const once=new IntersectionObserver((entries,observer)=>{
      for(const entry of entries){
        if(!entry.isIntersecting) continue;
        entry.target.classList.add("uc-arrived"); observer.unobserve(entry.target);
      }
    },{threshold:.08});
    for(const id of ["catalog","quote","compare","history"]) once.observe(el(id));
  }
  render(); history();
})();
