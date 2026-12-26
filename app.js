(() => {
  "use strict";
  const cfg = window.APP_CONFIG || {};
  const $ = id => document.getElementById(id);
  const state = { items: [], foods: [], recent: [] };
  const validConfig = () => cfg.API_URL && !cfg.API_URL.includes("PASTE_") && cfg.ACCESS_KEY && !cfg.ACCESS_KEY.includes("REPLACE_");
  const setStatus = online => { $("connection-status").style.background = online ? "#5b946b" : "#d2a34a"; };
  const setMessage = (id, msg, error=false) => { $(id).textContent = msg; $(id).style.color = error ? "#a34c42" : "var(--green)"; };
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const stamp = value => { const d = new Date(value); return isNaN(d) ? "" : d.toLocaleString([], {month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}); };

  async function post(payload) {
    if (!validConfig()) throw new Error("Set up config.js before saving.");
    // text/plain avoids a browser preflight; Apps Script receives the JSON body.
    await fetch(cfg.API_URL, {method:"POST", mode:"no-cors", headers:{"Content-Type":"text/plain;charset=utf-8"}, body:JSON.stringify({...payload,key:cfg.ACCESS_KEY})});
  }
  function getJsonp(action) {
    return new Promise((resolve,reject) => {
      if (!validConfig()) return reject(new Error("Set up config.js before loading data."));
      const callback = "giCallback" + Date.now() + Math.floor(Math.random()*10000);
      const script = document.createElement("script");
      const timeout = setTimeout(() => { cleanup(); reject(new Error("The sheet did not respond. Check your connection and Apps Script deployment.")); }, 15000);
      function cleanup(){ clearTimeout(timeout); delete window[callback]; script.remove(); }
      window[callback] = data => { cleanup(); data && data.ok ? resolve(data) : reject(new Error(data?.error || "Could not load data.")); };
      script.onerror = () => { cleanup(); reject(new Error("Could not connect to the spreadsheet.")); };
      script.src = `${cfg.API_URL}?action=${encodeURIComponent(action)}&key=${encodeURIComponent(cfg.ACCESS_KEY)}&callback=${callback}&_=${Date.now()}`;
      document.body.appendChild(script);
    });
  }
  async function loadFoods() {
    const data = await getJsonp("foods");
    state.foods = data.foods || [];
    $("food-suggestions").innerHTML = state.foods.map(f => `<option value="${esc(f)}"></option>`).join("");
  }
  async function loadRecent() {
    $("recent-list").innerHTML = '<div class="panel empty-state">Loading your logs…</div>';
    try {
      const data = await getJsonp("recent");
      state.recent = data.logs || [];
      renderRecent();
      $("last-sync").textContent = "Synced " + new Date().toLocaleTimeString([], {hour:"numeric",minute:"2-digit"});
      setStatus(true);
      setMessage("recent-message", "");
    } catch(e) {
      $("recent-list").innerHTML = `<div class="panel empty-state">${esc(e.message)}</div>`;
      setMessage("recent-message", "Your existing records have not been changed.", true);
      setStatus(false);
    }
  }
  function renderItems() {
    $("item-count").textContent = `${state.items.length} ${state.items.length === 1 ? "item" : "items"}`;
    $("log-meal").disabled = !state.items.length;
    $("clear-meal").disabled = !state.items.length;
    if (!state.items.length) { $("meal-items").className = "panel empty-state"; $("meal-items").textContent = "Your meal is empty. Add your first food above."; return; }
    $("meal-items").className = "panel";
    $("meal-items").innerHTML = state.items.map((item,i) => `<div class="meal-item"><div><div class="food-title">${esc(item.food)}</div><div class="food-tags">Gluten: ${esc(item.gluten)} · Lactose: ${esc(item.lactose)}</div></div><button class="remove-item" data-remove="${i}" aria-label="Remove ${esc(item.food)}">×</button></div>`).join("");
    $("meal-items").querySelectorAll("[data-remove]").forEach(btn => btn.addEventListener("click", () => { state.items.splice(Number(btn.dataset.remove),1); renderItems(); }));
  }
  $("food-form").addEventListener("submit", e => {
    e.preventDefault();
    const food = $("food-name").value.trim();
    if (!food) return;
    const normalized = food.replace(/\s+/g," ");
    state.items.push({food:normalized,gluten:$("gluten-level").value,lactose:$("lactose-level").value});
    $("food-name").value = "";
    $("food-name").focus();
    renderItems();
  });
  $("clear-meal").addEventListener("click", () => { state.items=[]; renderItems(); setMessage("meal-message",""); });
  $("log-meal").addEventListener("click", async () => {
    if (!state.items.length) return;
    const button=$("log-meal"); button.disabled=true; button.textContent="Saving…";
    try {
      await post({action:"meal",items:state.items});
      state.items=[]; renderItems(); setMessage("meal-message","Meal submitted. Refresh Recent logs to confirm it appears.");
      await loadFoods();
    } catch(e) { setMessage("meal-message",e.message,true); }
    finally { button.textContent="Log meal"; button.disabled=!state.items.length; }
  });
  $("intensity").addEventListener("input", e => $("intensity-value").textContent=e.target.value);
  $("symptom-form").addEventListener("submit", async e => {
    e.preventDefault(); const button=e.submitter; button.disabled=true; button.textContent="Saving…";
    const symptom=document.querySelector('input[name="symptom"]:checked').value;
    try {
      await post({action:"symptom",symptom,intensity:Number($("intensity").value)});
      setMessage("symptom-message","Symptom submitted. Refresh Recent logs to confirm it appears.");
    } catch(err) { setMessage("symptom-message",err.message,true); }
    finally { button.disabled=false; button.textContent="Log symptom"; }
  });
  function renderRecent() {
    if (!state.recent.length) { $("recent-list").innerHTML='<div class="panel empty-state">No logs yet. Your entries will appear here.</div>'; return; }
    $("recent-list").innerHTML=state.recent.map(log => {
      if(log.type==="meal") return `<article class="recent-card"><div class="log-top"><span class="log-kind">Meal</span><time class="log-time">${esc(stamp(log.timestamp))}</time></div><div class="log-content">${(log.items||[]).map(i=>esc(i.food)).join(", ")}</div><div class="log-meta">${(log.items||[]).map(i=>`${esc(i.food)} — gluten ${esc(i.gluten).toLowerCase()}, lactose ${esc(i.lactose).toLowerCase()}`).join(" · ")}</div></article>`;
      return `<article class="recent-card"><div class="log-top"><span class="log-kind">Symptom</span><time class="log-time">${esc(stamp(log.timestamp))}</time></div><div class="log-content"><span class="symptom-badge">${esc(log.symptom)}</span>Intensity ${esc(log.intensity)} / 5</div></article>`;
    }).join("");
  }
  document.querySelectorAll(".tab").forEach(tab=>tab.addEventListener("click",()=>{
    document.querySelectorAll(".tab").forEach(t=>t.classList.toggle("active",t===tab));
    document.querySelectorAll(".screen").forEach(s=>s.classList.toggle("active",s.id===tab.dataset.screen));
    if(tab.dataset.screen==="recent-screen") loadRecent();
  }));
  $("refresh-logs").addEventListener("click",loadRecent);
  if ("serviceWorker" in navigator) window.addEventListener("load",()=>navigator.serviceWorker.register("./service-worker.js").catch(()=>{}));
  renderItems();
  if(validConfig()) { loadFoods().then(()=>setStatus(true)).catch(()=>setStatus(false)); }
  else { setStatus(false); setMessage("meal-message","Finish the setup in config.js to connect your spreadsheet.",true); }
})();
