"use strict";
const paths = {
  grid:"M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  users:"M3 20v-2a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v2 M13 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0 M16 4a3.5 3.5 0 0 1 0 6.5 M18 14q4 1 3 6",
  list:"M3 7h17l-4-4M21 17H4l4 4",
  help:"M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2q-2 1-2 3M12 17v.1",
  exit:"M10 4H4v16h6M10 12h11m-5-5 5 5-5 5",
  flask:"M9 3h6m-5 0v7l-6 9q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8",
  plus:"M12 5v14M5 12h14", close:"M6 6l12 12M18 6 6 18",
  in:"M18 6 6 18M6 8v10h10", out:"M6 18 18 6M8 6h10v10",
  eye:"M2 12q10-16 20 0-10 16-20 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  hide:"M3 3l18 18M9 5q7-2 13 7l-3 4M5 8l-3 4q6 9 13 7",
  copy:"M9 8h11v13H9zM15 5V3H4v13h2",
  edit:"M4 16 17 3l4 4-13 13-5 1zM14 6l4 4",
  lock:"M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3",
  save:"M3 3h14l4 4v14H3zM8 3v6h8V3M8 21v-7h8v7",
  download:"M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"
};
const icon = key => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[key]}"/></svg>`;
document.querySelectorAll("[data-icon]").forEach(i => i.outerHTML = icon(i.dataset.icon));
const $ = selector => document.querySelector(selector);
const screenEl = $("#screen"), dialog = $("dialog"), form = $("#form");
const key = "mintline-simulator-v1";
let db, active, page = "overview", hidden = false, filter = "all", timer, saved;
const esc = value => String(value).replace(/[&<>"']/g, c =>
  ({"&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"})[c]);
const money = n => hidden ? "₹ •••••" : new Intl.NumberFormat("en-IN",
  {style:"currency",currency:"INR"}).format(n/100);
const date = time => new Date(time).toLocaleDateString("en-GB",
  {day:"2-digit", month:"short", year:"numeric"});
const clock = time => new Date(time).toLocaleTimeString("en-US",
  {hour:"2-digit", minute:"2-digit"});
const spaced = n => n.match(/.{4}/g).join(" ");
const initials = a => esc(a.name.split(/\s+/).slice(0,2).map(s=>s[0]).join("").toUpperCase());
const btn = (action,label,style="",symbol="") =>
  `<button type="button" class="${style}" data-do="${action}">${symbol?icon(symbol):""}${label}</button>`;
const small = (action,label,symbol) => `<button type="button" class="small" title="${label}" aria-label="${label}" data-do="${action}">${icon(symbol)}</button>`;

function notify(s) {
  clearTimeout(timer);
  $("#toast").textContent = s;
  timer = setTimeout(() => $("#toast").textContent = "", 3500);
}
function save() {
  try {
    if (localStorage.getItem(key) !== saved) throw Error("conflict");
    const payload = JSON.stringify(db);
    localStorage.setItem(key, payload);
    saved = payload;
  } catch (error) {
    throw Error(error.message === "conflict" ? "Another tab made changes. Reload this page." :
      "Could not save. Check your browser storage.");
  }
}

// Engraved linework scales with the balance panel.
function waves() {
  let lines = "";
  for (let i=0; i<54; i++) {
    lines += `<path d="M -20 ${255+i*2} C ${170+i*4} ${275-i*5} ${252+i*2} ${-128+i*5} 590 ${50+i*4}"/>`;
  }
  return `<svg class="waves" viewBox="0 0 540 270" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>`;
}

function summary(a) {
  return `<div class="panels"><section class="balance">
    ${waves()}<div class="balanceHead">Available balance ${small("hide",hidden?"Show amounts":"Hide amounts", hidden?"hide":"eye")}</div>
    <div class="amount">${money(a.balance)}</div>
    <div class="number">${spaced(a.number)} ${small("copy","Copy account number","copy")}</div>
    <div class="actions">${btn("deposit","Deposit","lime","in")}${btn("withdraw","Withdraw","glass","out")}</div>
  </section>
  <section class="profile">
    <div class="row"><h2>Account details</h2>${small("edit","Edit account","edit")}</div>
    <div class="person"><span class="avatar">${initials(a)}</span><div><b>${esc(a.name)}</b><span>${a.sample?"Sample account":"Account holder"}</span></div></div>
    <div class="row meta">Account type <b>${a.type}</b></div>
    <div class="row meta">Opened on <b>${date(a.entries.at(-1).time)}</b></div>
    ${btn("details","View full details","link")}
  </section></div>`;
}

function filtered() {
  return active.entries.filter(e=>filter==="all" || (filter==="in")===(e.amount>0));
}
function historyPanel(full) {
  const rows = full ? filtered() : active.entries.slice(0,5);
  return `<section class="history">
    <div class="row"><h2>${full?"Transaction history":"Recent transactions"}</h2>
    ${full ? btn("export","Export CSV","outline","download") : btn("transactions","View all","link")}</div>
    ${full ? `<div class="filters">${[["all","All"],["in","Deposits"],["out","Withdrawals"]].map(([k,v])=>btn(k,v,k===filter?"selected":"")).join("")}</div>` : ""}
    <table><thead><tr><th>Transaction</th><th>Transaction ID</th><th>Date &amp; time</th><th>Amount</th><th>Balance</th></tr></thead>
    <tbody>${rows.map(e=>{
      const incoming=e.amount>0;
      return `<tr><td><div class="kind"><i class="${incoming?"incoming":"outgoing"}">${icon(incoming?"in":"out")}</i>
        <div>${incoming?"Deposit":"Withdrawal"}<small>${date(e.time)} · ${clock(e.time)}</small><small>#${e.id}</small></div></div></td>
        <td class="txid">#${e.id}</td><td>${date(e.time)}<span class="time">${clock(e.time)}</span></td>
        <td class="${incoming?"positive":"negative"}">${incoming?"+":"−"}${money(Math.abs(e.amount))}<small>Bal. ${money(e.balance)}</small></td>
        <td>${money(e.balance)}</td></tr>`;
    }).join("")}</tbody></table>
    ${rows.length?"":'<p class="empty">No matching transactions.</p>'}</section>`;
}

function directory() {
  return `<section class="directory"><h2>All accounts (${db.accounts.length})</h2>
    ${db.accounts.map((a,i)=>`<button data-do="open" data-index="${i}">
      <span class="avatar">${initials(a)}</span><div><b>${esc(a.name)}</b><span>${a.type} · ${spaced(a.number)}</span>
      <span>${esc(a.email)} · ${esc(a.phone)}</span></div><strong>${money(a.balance)}</strong>${icon("lock")}</button>`).join("")}
    ${db.accounts.length?"":"<p>Create a new account to get started.</p>"}</section>`;
}

function render() {
  const exited = page==="exit";
  document.body.classList.toggle("exited",exited);
  document.querySelectorAll("nav button").forEach(b=>b.classList.toggle("current",b.dataset.do===page));
  if (exited) {
    screenEl.innerHTML = `<section class="empty"><img src="mark.svg" width="48" alt=""><h1>Session saved</h1><p>Accounts are saved in this browser.</p>${btn("accounts","Open simulator","primary")}</section>`;
    return;
  }
  const title = {overview:"Overview",accounts:"Accounts",transactions:"Transactions"}[page];
  screenEl.innerHTML = `<header><h1>${title}</h1>${btn("create","New account","primary","plus")}</header>
    ${page==="accounts"?directory():active?
      (page==="overview"?summary(active):`<p class="caption">${esc(active.name)} · ${active.type} · ${spaced(active.number)}</p>`)+historyPanel(page==="transactions"):
      `<section class="empty"><h2>${db.accounts.length?"Select an account":"No accounts yet"}</h2><p>${db.accounts.length?"Unlock an account to see its balance and history.":"Create a fictional account with at least ₹2,000."}</p>${db.accounts.length?btn("accounts","Browse accounts","primary"):btn("create","Create account","primary")}</section>`}
    <footer><span>${icon("flask")} Banking simulator · Fictional data only</span>${btn("save","Save locally","link","save")}</footer>`;
}

function modal(title,content,label,submit,style="primary") {
  form.innerHTML = `<div class="row"><h2 id="title">${title}</h2>${small("close","Close","close")}</div>
    ${content}<div class="error" role="alert"></div>
    ${label?`<button class="submit ${style}">${label}</button>`:""}`;
  if (!dialog.open) dialog.showModal();
  form.querySelector("input")?.focus();
  const control = form.querySelector(".submit");
  form.onsubmit = async e => {
    e.preventDefault();
    if (!submit || control.disabled) return;
    control.disabled = true;
    try {
      const fields = Object.fromEntries(new FormData(form));
      for(const k of Object.keys(fields)) fields[k] = fields[k].trim();
      await submit(fields,control);
    } catch(error) {
      $(".error").textContent = error.message;
    } finally { control.disabled = false; }
  };
}
function commit(change) {
  const backup = structuredClone(db);
  const number = active?.number;
  try { change(); save(); }
  catch(e) {
    db = backup;
    active = db.accounts.find(a=>a.number===number);
    throw e;
  }
}
function done(msg, dest="overview") {
  dialog.close();
  page = dest;
  filter = "all";
  render();
  if(msg) notify(msg);
}
function pinField(a) {
  return `<label>Simulator PIN<input type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" name="pin" required placeholder="4 digits" autocomplete="new-password"></label>${a.sample?"<p class='hint'>Sample PIN <b>1234</b></p>":""}`;
}
async function verify(a,pin,control) {
  const hash = await Ledger.verifier(a.number,pin);
  if (!dialog.open || !control.isConnected) return false;
  if (a.hash!==hash) throw Error("Incorrect PIN. Try again.");
  return true;
}
function unlock(a,then) {
  modal("Unlock account",`<p>${esc(a.name)} · ${spaced(a.number)}</p>${pinField(a)}`,"Unlock",async ({pin},c)=>{
    if(await verify(a,pin,c)) { active=a; then(); }
  });
}
function editor(edit) {
  const a = edit?active:{};
  const field = (k,title,max,attr="") => `<label>${title}<input required name="${k}" maxlength="${max}" value="${esc(a[k]||"")}" ${attr}></label>`;
  modal(edit?"Edit account":"New account",`<p>Use fictional details only. Saved on this device.</p>
    ${field("name","Customer name",80)}
    ${field("address","Address",160)}
    <div class="pair">${field("phone","Phone",15,'inputmode="numeric" pattern="[0-9]{10,15}" placeholder="10 to 15 digits"')}
    ${field("dob","Date of birth",10,'placeholder="DD/MM/YYYY"')}</div>
    ${field("email","Email",120,'type="email"')}
    <label>Account type<select name="type"><option>Savings</option><option ${a.type==="Current"?"selected":""}>Current</option></select></label>
    ${edit?"":field("opening","Opening deposit (₹)",15,'inputmode="decimal" placeholder="Minimum ₹2,000"')}`,
    edit?"Save changes":"Create account",async ({opening,...fields},control)=>{
      if (Object.values(fields).some(v=>!v)) throw Error("Fill in all fields.");
      if (!Ledger.checkDate(fields.dob)) throw Error("Enter a valid birth date in DD/MM/YYYY format.");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(fields.email)) throw Error("Check the email address.");
      if (edit) {
        commit(()=>Object.assign(active,fields));
        done("Account updated.");
        return;
      }
      const amount=Ledger.parse(opening);
      if (amount<200000) throw Error("The minimum opening deposit is ₹2,000.");
      let number;
      do { number="5"+Ledger.digits(15); } while(db.accounts.some(x=>x.number===number));
      const pin=Ledger.digits(4);
      const hash=await Ledger.verifier(number,pin);
      if (!dialog.open || !control.isConnected) return;
      commit(()=>{
        active={...fields, number, hash, balance:0, entries:[]};
        Ledger.post(db,active,amount);
        db.accounts.unshift(active);
      });
      page="overview"; hidden=false; render();
      modal("Account created",`<p>Save this simulator PIN. It is shown only once.</p>
        <p>Account number<br><b id="newNumber">${spaced(number)}</b></p>
        <p>Simulator PIN<br><strong id="newPin">${pin}</strong></p>`,"Done",()=>done());
    });
}
function move(deposit) {
  const title=deposit?"Deposit":"Withdraw";
  modal(title+" money",`<p>${esc(active.name)} · ${spaced(active.number)}</p>
    <p>Available balance <b>${money(active.balance)}</b></p>
    <label>Amount (₹)<input name="amount" inputmode="decimal" maxlength="15" required placeholder="0.00"></label>
    ${pinField(active)}`,title,async({amount,pin},control)=>{
      const value=Ledger.parse(amount);
      if(!await verify(active,pin,control)) return;
      commit(()=>Ledger.post(db,active,deposit?value:-value));
      done(`${deposit?"Deposit":"Withdrawal"} successful. Balance ${money(active.balance)}`);
    });
}
function details() {
  const a=active;
  const fields={"Name":a.name,"Number":spaced(a.number),"Type":a.type,"Balance":money(a.balance),
    "Birth date":a.dob,"Phone":a.phone,"Email":a.email,"Address":a.address,
    "Opened":date(a.entries.at(-1).time),"PIN":"••••"};
  modal("Account details",`<dl>${Object.entries(fields).map(([k,v])=>`<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
    ${btn("delete","Delete account","dangerLink")}`,"Edit details",()=>editor(true));
}
function exportCSV() {
  const rows=filtered().map(e=>[e.id,e.amount>0?"Deposit":"Withdrawal",new Date(e.time).toISOString(),
    (Math.abs(e.amount)/100).toFixed(2),(e.balance/100).toFixed(2)].join(","));
  if(!rows.length) return notify("No transactions to export.");
  const data=["ID,Type,Timestamp (UTC),Amount (INR),Balance (INR)",...rows].join("\r\n");
  const link=document.createElement("a");
  link.href=URL.createObjectURL(new Blob([data],{type:"text/csv"}));
  link.download="transactions-"+active.number.slice(-4)+".csv";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}
dialog.addEventListener("close",()=>{if(!dialog.open) form.replaceChildren();});
document.addEventListener("click",async e=>{
  const b=e.target.closest("[data-do]");
  if(!b || !db) return;
  const action=b.dataset.do;
  try {
    switch(action) {
      case "help":
        modal("Demo guide",`<p>This classroom simulator uses fictional money. Never enter real banking or personal details.</p>
          <p>The sample account PIN is <b>1234</b>. Try a deposit, then check Transactions to see the new balance.</p>
          <p>New accounts need ₹2,000 or more. Keep the generated PIN for later. Select Accounts to switch, or open full details to edit or delete.</p>
          <p>Changes save in this browser. Clearing site data removes them.</p>`,"Got it",()=>dialog.close());break;
      case "accounts": case "overview": page=action; render(); break;
      case "transactions":
        if(active && !active.sample) unlock(active,()=>done(null,"transactions"));
        else done(null,"transactions");
        break;
      case "all": case "in": case "out": filter=action; render();break;
      case "create": editor(false);break;
      case "open": unlock(db.accounts[Number(b.dataset.index)],()=>done());break;
      case "deposit": case "withdraw": move(action==="deposit");break;
      case "edit": unlock(active,()=>editor(true));break;
      case "details": unlock(active,details);break;
      case "delete":
        modal("Delete account?",`<p>Remove ${esc(active.name)} (${spaced(active.number)}) and all its transactions from this browser? This cannot be undone.</p>${pinField(active)}`,
          "Confirm deletion",async({pin},control)=>{
            if(!await verify(active,pin,control)) return;
            commit(()=>{ db.accounts=db.accounts.filter(a=>a!==active); active=null; });
            done("Account deleted.","accounts");
          },"danger");break;
      case "copy": await navigator.clipboard.writeText(active.number);notify("Account number copied.");break;
      case "close": dialog.close();break;
      case "save": save();notify("Accounts saved in this browser.");break;
      case "exit": save(); active=null; done(null,"exit");break;
      case "hide": hidden=!hidden;render();break;
      case "export": exportCSV();break;
    }
  } catch(error) { notify(error.message); }
});

async function start() {
  saved=localStorage.getItem(key);
  db=saved?JSON.parse(saved):await Ledger.sample();
  if(!saved) save();
  active=db.accounts.find(a=>a.sample);
  if(!active) page="accounts";
  render();
}
start().catch(()=>{
  db=null;
  screenEl.textContent="Unable to load the simulator. Check browser storage permissions and reload.";
});
