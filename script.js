// script.js - zentrale Logik für Index, Config & Login
// --- Konfiguration (hier änderst du PIN und Passwort) ---
const ADMIN_PIN = '8811';    // <-- Personalnummer (ändere hier)
const ADMIN_PW  = 'S159753'; // <-- Passwort (ändere hier)
// ------------------------------------------------------

const STORAGE_KEY = 'autoTeile.parts.v1';
const BUY_SESSION = 'autoTeile.buy';
const SELL_SESSION = 'autoTeile.sell';
const AUTH_SESSION = 'autoTeile.auth.v1';

const DEMO_PARTS = [
  {id: 'p_scheinwerfer', name: 'Scheinwerfer', buy: 20.00, sell: 60.00, defaultQty:1},
  {id: 'p_stossstange', name: 'Stoßstange', buy: 30.00, sell: 120.00, defaultQty:1},
  {id: 'p_bremsbelaege', name: 'Bremsbeläge (Satz)', buy: 15.00, sell: 45.00, defaultQty:1}
];

// --- Storage Helpers ---
function readParts(){ try{ const d = localStorage.getItem(STORAGE_KEY); return d ? JSON.parse(d) : []; }catch(e){ console.error('readParts',e); return []; } }
function writeParts(parts){ try{ localStorage.setItem(STORAGE_KEY, JSON.stringify(parts)); }catch(e){ console.error('writeParts',e); } }
function ensureDemo(){ if(!localStorage.getItem(STORAGE_KEY) || readParts().length===0){ writeParts(DEMO_PARTS); } }

// --- Auth Helpers ---
function isAuthenticated(){ return sessionStorage.getItem(AUTH_SESSION) === 'true'; }
function login(pin,pw){ if(pin === ADMIN_PIN && pw === ADMIN_PW){ sessionStorage.setItem(AUTH_SESSION,'true'); return true; } return false; }
function logout(){ sessionStorage.removeItem(AUTH_SESSION); }

// Small util
function id(){ return 'p_' + Math.random().toString(36).slice(2,9); }
function escapeHtml(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

document.addEventListener('DOMContentLoaded', ()=>{
  ensureDemo(); // ensure something exists

  // --- LOGIN PAGE ---
  const loginForm = document.getElementById('loginForm');
  if(loginForm){
    document.getElementById('backHome').addEventListener('click', ()=> location.href='index.html');
    loginForm.addEventListener('submit', (e)=>{
      e.preventDefault();
      const pin = document.getElementById('pin').value.trim();
      const pw  = document.getElementById('pw').value;
      const msg = document.getElementById('login-msg');
      if(login(pin,pw)){
        msg.style.color = '#a7f3a7'; msg.textContent = 'Erfolgreich eingeloggt — weiter zur Konfiguration...';
        setTimeout(()=> location.href = 'config.html', 600);
      } else {
        msg.style.color = '#ffb4b4'; msg.textContent = 'Falsche Zugangsdaten.';
      }
    });
    return;
  }

  // --- CONFIG PAGE (geschützt) ---
  const partForm = document.getElementById('partForm');
  const partsList = document.getElementById('partsList');
  if(partForm){
    // Schutz: wenn nicht eingeloggt -> weiter zur loginseite
    if(!isAuthenticated()){ location.href = 'login.html'; return; }

    // Logout button
    const logoutBtn = document.getElementById('logoutBtn');
    logoutBtn?.addEventListener('click', ()=>{ logout(); location.href='index.html'; });

    // Render configuration list
    function renderConfig(){
      const parts = readParts();
      partsList.innerHTML = '';
      parts.forEach(p => {
        const el = document.createElement('div'); el.className = 'part-row';
        el.innerHTML = `
          <div style="flex:1">${escapeHtml(p.name)}</div>
          <div>Einkauf: ${Number(p.buy).toFixed(2)}€</div>
          <div>Verkauf: ${Number(p.sell).toFixed(2)}€</div>
          <div>
            <button class="btn small" data-action="edit" data-id="${p.id}">✎</button>
            <button class="btn small ghost" data-action="del" data-id="${p.id}">🗑</button>
          </div>
        `;
        partsList.appendChild(el);
      });

      // Attach events
      partsList.querySelectorAll('[data-action=del]').forEach(b => b.addEventListener('click', ev => {
        const id = ev.currentTarget.dataset.id;
        const newParts = readParts().filter(x => x.id !== id);
        writeParts(newParts); renderConfig();
      }));

      partsList.querySelectorAll('[data-action=edit]').forEach(b => b.addEventListener('click', ev => {
        const id = ev.currentTarget.dataset.id;
        const p = readParts().find(x => x.id === id); if(!p) return;
        document.getElementById('p-name').value = p.name;
        document.getElementById('p-buy').value = p.buy;
        document.getElementById('p-sell').value = p.sell;
        document.getElementById('p-q').value = p.defaultQty || 1;
        partForm.dataset.editId = id;
        window.scrollTo({top:0,behavior:'smooth'});
      }));
    }

    // submit add/edit
    partForm.addEventListener('submit', e => {
      e.preventDefault();
      const name = document.getElementById('p-name').value.trim();
      const buy = parseFloat(document.getElementById('p-buy').value) || 0;
      const sell = parseFloat(document.getElementById('p-sell').value) || 0;
      const qty = parseInt(document.getElementById('p-q').value) || 1;

      const parts = readParts();
      if(partForm.dataset.editId){
        const idEdit = partForm.dataset.editId;
        const idx = parts.findIndex(x => x.id === idEdit);
        if(idx >= 0){
          parts[idx] = {...parts[idx], name, buy, sell, defaultQty: qty};
        }
        delete partForm.dataset.editId;
      } else {
        parts.push({id: id(), name, buy, sell, defaultQty: qty});
      }
      writeParts(parts);
      partForm.reset();
      document.getElementById('p-q').value = 1;
      renderConfig();
    });

    document.getElementById('cancelEdit').addEventListener('click', ()=>{ partForm.reset(); delete partForm.dataset.editId; });
    document.getElementById('importDemo').addEventListener('click', ()=>{ if(confirm('Demo-Teile laden? (überschreibt nicht, sondern hängt an)')){ const p = readParts(); writeParts(p.concat(DEMO_PARTS)); renderConfig(); } });
    document.getElementById('exportParts').addEventListener('click', ()=>{
      const blob = new Blob([JSON.stringify(readParts(), null, 2)], {type: 'application/json'});
      const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href=url; a.download='teile-config.json'; a.click(); URL.revokeObjectURL(url);
    });
    document.getElementById('clearAll').addEventListener('click', ()=>{ if(confirm('Alle Teile löschen?')){ localStorage.removeItem(STORAGE_KEY); renderConfig(); } });

    renderConfig();
    return;
  }

  // --- INDEX PAGE ---
  const buyList = document.getElementById('buy-list');
  const sellList = document.getElementById('sell-list');
  const openPartsBuy = document.getElementById('openPartsBuy');
  const openPartsSell = document.getElementById('openPartsSell');
  const partsModal = document.getElementById('partsModal');
  const partsContainer = document.getElementById('partsContainer');
  const modalCancel = document.getElementById('modalCancel');
  const modalAdd = document.getElementById('modalAdd');
  const buySub = document.getElementById('buy-sub');
  const buyTotal = document.getElementById('buy-total');
  const sellSub = document.getElementById('sell-sub');
  const sellTotal = document.getElementById('sell-total');
  const clearBuy = document.getElementById('clearBuy');
  const clearSell = document.getElementById('clearSell');

  if(!buyList || !sellList) return;

  let modalMode = 'buy';

  function renderMain(){
    buyList.innerHTML = ''; sellList.innerHTML='';
    const buySel = JSON.parse(sessionStorage.getItem(BUY_SESSION) || '[]');
    const sellSel = JSON.parse(sessionStorage.getItem(SELL_SESSION) || '[]');
    buySel.forEach(r => addRowToList(r,'buy'));
    sellSel.forEach(r => addRowToList(r,'sell'));
    calcAll();
  }

  function addRowToList(item, mode){
    const row = document.createElement('div'); row.className='item-row'; row.dataset.partId = item.id;
    const price = (mode==='buy' ? item.buy : item.sell);
    const qty = item.qty || item.defaultQty || 1;
    row.innerHTML = `
      <div style="flex:1">${escapeHtml(item.name)}</div>
      <div>${Number(price).toFixed(2)} €</div>
      <div><input type="number" min="0" step="1" value="${qty}" data-price="${Number(price).toFixed(2)}"></div>
      <div><button class="btn small" data-action="remove">✖</button></div>
    `;
    const list = mode === 'buy' ? buyList : sellList;
    list.appendChild(row);
    row.querySelector('input[type=number]').addEventListener('input', calcAll);
    row.querySelector('[data-action=remove]').addEventListener('click', ()=>{ row.remove(); saveSessionFromDom(mode); calcAll(); });
  }

  function saveSessionFromDom(mode){
    const list = mode === 'buy' ? buyList : sellList;
    const arr = [];
    list.querySelectorAll('.item-row').forEach(r=>{
      const id = r.dataset.partId;
      const name = r.children[0].textContent.trim();
      const price = parseFloat(r.querySelector('input').dataset.price) || 0;
      const qty = parseInt(r.querySelector('input').value) || 0;
      arr.push({id,name,price,qty});
    });
    sessionStorage.setItem(mode === 'buy'? BUY_SESSION : SELL_SESSION, JSON.stringify(arr));
  }

  function calcAll(){
    let bsub=0; buyList.querySelectorAll('.item-row').forEach(r=>{ const inp = r.querySelector('input'); const qty = parseFloat(inp.value)||0; const price = parseFloat(inp.dataset.price)||0; bsub += qty*price; });
    buySub.textContent = bsub.toFixed(2); buyTotal.textContent = (bsub*1.19).toFixed(2);
    let ssub=0; sellList.querySelectorAll('.item-row').forEach(r=>{ const inp = r.querySelector('input'); const qty = parseFloat(inp.value)||0; const price = parseFloat(inp.dataset.price)||0; ssub += qty*price; });
    sellSub.textContent = ssub.toFixed(2); sellTotal.textContent = (ssub*1.19).toFixed(2);
    saveSessionFromDom('buy'); saveSessionFromDom('sell');
  }

  function openModal(mode){
    modalMode = mode; partsContainer.innerHTML = '';
    const parts = readParts();
    parts.forEach(p=>{
      const wrapper = document.createElement('label'); wrapper.className='part-row';
      wrapper.innerHTML = `
        <input type="checkbox" data-id="${p.id}" data-name="${escapeHtml(p.name)}" data-buy="${Number(p.buy).toFixed(2)}" data-sell="${Number(p.sell).toFixed(2)}">
        <span style="flex:1">${escapeHtml(p.name)} — Einkauf ${Number(p.buy).toFixed(2)} € / Verkauf ${Number(p.sell).toFixed(2)} €</span>
        <input type="number" min="1" step="1" value="${p.defaultQty || 1}" style="width:80px;" data-for="${p.id}">
      `;
      partsContainer.appendChild(wrapper);
    });
    partsModal.classList.remove('hidden');
  }

  modalCancel.addEventListener('click', ()=> partsModal.classList.add('hidden'));

  modalAdd.addEventListener('click', ()=>{
    const checks = partsContainer.querySelectorAll('input[type=checkbox]:checked');
    checks.forEach(chk=>{
      const id = chk.dataset.id; const name = chk.dataset.name;
      const buy = parseFloat(chk.dataset.buy) || 0; const sell = parseFloat(chk.dataset.sell) || 0;
      const qtyInput = partsContainer.querySelector(`input[data-for="${id}"]`);
      const qty = parseInt(qtyInput.value) || 1;
      const item = {id,name,buy,sell,qty,defaultQty:qty};
      if(modalMode === 'buy') addRowToList(item,'buy'); else addRowToList(item,'sell');
    });
    saveSessionFromDom(modalMode); calcAll(); partsModal.classList.add('hidden');
  });

  openPartsBuy.addEventListener('click', ()=> openModal('buy'));
  openPartsSell.addEventListener('click', ()=> openModal('sell'));

  clearBuy.addEventListener('click', ()=>{ buyList.innerHTML=''; saveSessionFromDom('buy'); calcAll(); });
  clearSell.addEventListener('click', ()=>{ sellList.innerHTML=''; saveSessionFromDom('sell'); calcAll(); });

  renderMain();
});
