/* =========================================================================
   YOLO MATKA - MASTER ADMIN PANEL LOGIC
   ========================================================================= */
const ADM = {
  loggedIn: false,
  adminUser: null,
  markets: [],
  users: [],
  bids: [],
  funds: [],
  txs: [],
  settings: null
};

function showAdmToast(msg, isError = false) {
  const el = document.getElementById("adminToast");
  if (!el) return;
  el.textContent = msg;
  el.style.background = isError ? "#dc2626" : "#6d28d9";
  el.classList.add("show");
  clearTimeout(showAdmToast._t);
  showAdmToast._t = setTimeout(() => el.classList.remove("show"), 2800);
}

function fmtINR(n) {
  return "₹" + Number(n || 0).toFixed(2);
}

function toggleMobileSidebar() {
  document.getElementById("adminSidebar")?.classList.toggle("open");
}

function switchAdminTab(tabName, btnEl) {
  document.querySelectorAll(".nav-item").forEach(b => b.classList.remove("active"));
  if (btnEl) btnEl.classList.add("active");
  else {
    const targetBtn = document.querySelector(`.nav-item[data-tab="${tabName}"]`);
    if (targetBtn) targetBtn.classList.add("active");
  }

  document.querySelectorAll(".tab-panel").forEach(p => p.classList.remove("active"));
  const panel = document.getElementById(`tab-${tabName}`);
  if (panel) panel.classList.add("active");

  const titles = {
    dashboard: "Master Dashboard",
    markets: "Markets & Timings Control",
    results: "Declare Result & Auto Win Payout",
    load: "0–9 Ank & Pana Load Analysis",
    funds: "Deposit & Withdraw Requests",
    users: "Users & Wallet Control",
    bids: "Bids & Passbook Ledger",
    settings: "Live App Settings (UPI, QR, Ticker, Rates)"
  };
  document.getElementById("adminPageTitle").textContent = titles[tabName] || "Admin Panel";
  document.getElementById("adminSidebar")?.classList.remove("open");
  renderCurrentAdminTab(tabName);
}

async function handleAdminLogin(e) {
  e.preventDefault();
  const u = document.getElementById("adminUserInput").value.trim();
  const p = document.getElementById("adminPassInput").value.trim();
  const msg = document.getElementById("adminLoginMsg");
  const btn = document.getElementById("adminLoginBtn");

  btn.disabled = true;
  btn.textContent = "CHECKING...";
  msg.textContent = "";

  try {
    const rows = await window.YoloDB.select(
      "admin_accounts",
      `username=eq.${encodeURIComponent(u)}&password=eq.${encodeURIComponent(p)}&select=*`
    );
    if (!rows.length) {
      msg.textContent = "गलत Admin Username या Password!";
      btn.disabled = false;
      btn.textContent = "LOGIN TO PANEL";
      return;
    }

    ADM.loggedIn = true;
    ADM.adminUser = rows[0];
    sessionStorage.setItem("yolo_admin_session", JSON.stringify({
      username: rows[0].username,
      role: rows[0].role,
      ts: Date.now()
    }));

    document.getElementById("adminLoginScreen").classList.add("hidden");
    document.getElementById("adminShell").classList.remove("hidden");
    await refreshAllAdminData();
    showAdmToast(`Welcome ${rows[0].username}!`);
  } catch (err) {
    msg.textContent = "Login Error: " + err.message;
  } finally {
    btn.disabled = false;
    btn.textContent = "LOGIN TO PANEL";
  }
}

function handleAdminLogout() {
  ADM.loggedIn = false;
  ADM.adminUser = null;
  sessionStorage.removeItem("yolo_admin_session");
  document.getElementById("adminShell").classList.add("hidden");
  document.getElementById("adminLoginScreen").classList.remove("hidden");
  showAdmToast("Logged out");
}

async function refreshAllAdminData() {
  try {
    const [markets, users, bids, funds, txs, settingsRows] = await Promise.all([
      window.YoloDB.select("markets", "order=sort_order.asc,id.asc"),
      window.YoloDB.select("app_users", "order=user_id.desc"),
      window.YoloDB.select("bids", "order=created_at.desc&limit=500"),
      window.YoloDB.select("fund_requests", "order=created_at.desc&limit=300"),
      window.YoloDB.select("wallet_transactions", "order=created_at.desc&limit=300"),
      window.YoloDB.select("app_settings", "id=eq.1")
    ]);

    ADM.markets = markets;
    ADM.users = users;
    ADM.bids = bids;
    ADM.funds = funds;
    ADM.txs = txs;
    ADM.settings = settingsRows[0] || {
      id: 1,
      upi_id: "merchant@upi",
      qr_image_url: "",
      whatsapp_no: "919999999999",
      telegram_link: "https://t.me/yolomatka",
      ticker_text: "★ YOLO MATKA • LIVE RESULT & INSTANT WALLET ★",
      notice_text: "Welcome to YOLO MATKA. Fast Deposit & Withdrawal 24x7.",
      min_deposit: 100,
      min_withdraw: 500,
      game_rates: { SINGLE: 9.5, JODI: 95, SINGLE_PANA: 140, DOUBLE_PANA: 280, TRIPLE_PANA: 700, HALF_SANGAM: 1000, FULL_SANGAM: 10000 }
    };

    const nowTime = new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    const syncEl = document.getElementById("adminSyncTime");
    if (syncEl) syncEl.textContent = "Synced: " + nowTime;

    const activeTab = document.querySelector(".tab-panel.active")?.id?.replace("tab-", "") || "dashboard";
    renderCurrentAdminTab(activeTab);
  } catch (err) {
    showAdmToast("Sync Error: " + err.message, true);
  }
}

function renderCurrentAdminTab(tab) {
  if (tab === "dashboard") renderDashboard();
  else if (tab === "markets") renderMarketsTab();
  else if (tab === "results") renderResultsTab();
  else if (tab === "load") renderLoadTab();
  else if (tab === "funds") renderFundsTab();
  else if (tab === "users") renderUsersTab();
  else if (tab === "bids") renderBidsTab();
  else if (tab === "settings") renderSettingsTab();
}

function renderDashboard() {
  const totalUsers = ADM.users.length;
  const totalWallet = ADM.users.reduce((s, u) => s + Number(u.wallet_balance || 0), 0);
  const pendingFunds = ADM.funds.filter(f => f.status === "PENDING").length;
  const totalBidsAmt = ADM.bids.reduce((s, b) => s + Number(b.points || 0), 0);
  const totalWinAmt = ADM.bids.reduce((s, b) => s + Number(b.win_amount || 0), 0);
  const netProfit = totalBidsAmt - totalWinAmt;

  document.getElementById("tab-dashboard").innerHTML = `
    <div class="stats-grid">
      <div class="stat-card"><div class="stat-label">TOTAL USERS</div><div class="stat-val">${totalUsers}</div></div>
      <div class="stat-card"><div class="stat-label">ALL USERS WALLET</div><div class="stat-val" style="color:var(--green)">${fmtINR(totalWallet)}</div></div>
      <div class="stat-card"><div class="stat-label">PENDING FUND REQ</div><div class="stat-val" style="color:var(--gold)">${pendingFunds}</div></div>
      <div class="stat-card"><div class="stat-label">TOTAL BIDS</div><div class="stat-val" style="color:var(--blue)">${fmtINR(totalBidsAmt)}</div></div>
      <div class="stat-card"><div class="stat-label">TOTAL WIN PAYOUT</div><div class="stat-val" style="color:var(--red)">${fmtINR(totalWinAmt)}</div></div>
      <div class="stat-card"><div class="stat-label">NET PROFIT / LOSS</div><div class="stat-val" style="color:${netProfit >= 0 ? "var(--green)" : "var(--red)"}">${fmtINR(netProfit)}</div></div>
    </div>

    <div class="panel-card">
      <h3>🕒 Recent Fund Requests</h3>
      <div class="table-wrap">
        <table class="adm-tbl">
          <thead><tr><th>User ID</th><th>Type</th><th>Amount</th><th>Method / UTR</th><th>Status</th></tr></thead>
          <tbody>
            ${ADM.funds.slice(0, 8).map(f => `
              <tr>
                <td>#${f.user_id}</td>
                <td>${f.req_type}</td>
                <td><b>${fmtINR(f.amount)}</b></td>
                <td>${f.method} ${f.utr_number ? "(" + f.utr_number + ")" : ""}</td>
                <td><span class="badge ${f.status === "SUCCESS" ? "badge-green" : f.status === "REJECTED" ? "badge-red" : "badge-gold"}">${f.status}</span></td>
              </tr>
            `).join("") || `<tr><td colspan="5">कोई फंड रिक्वेस्ट नहीं है</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderMarketsTab() {
  document.getElementById("tab-markets").innerHTML = `
    <div class="panel-card">
      <h3>➕ नया मार्केट जोड़ें</h3>
      <div class="form-grid-3">
        <div class="field"><label>Market Name</label><input type="text" id="newMktName" placeholder="STAR MORNING" /></div>
        <div class="field"><label>Open Time</label><input type="text" id="newMktOpen" placeholder="10:00 AM" /></div>
        <div class="field"><label>Close Time</label><input type="text" id="newMktClose" placeholder="11:00 AM" /></div>
      </div>
      <button class="btn-primary" style="max-width:220px;margin-top:8px" onclick="addNewMarket()">Add Market</button>
    </div>

    <div class="panel-card">
      <h3>📋 सभी मार्केट्स (Timings, Status & Live Toggle)</h3>
      <div class="table-wrap">
        <table class="adm-tbl">
          <thead><tr><th>Market</th><th>Open</th><th>Close</th><th>Result</th><th>Status Label</th><th>Running</th><th>Action</th></tr></thead>
          <tbody>
            ${ADM.markets.map(m => `
              <tr>
                <td><b>${m.name}</b></td>
                <td><input type="text" id="mOpen_${m.id}" value="${m.open_time}" style="width:92px;padding:5px;background:var(--bg-dark);color:#fff;border:1px solid var(--border);border-radius:6px" /></td>
                <td><input type="text" id="mClose_${m.id}" value="${m.close_time}" style="width:92px;padding:5px;background:var(--bg-dark);color:#fff;border:1px solid var(--border);border-radius:6px" /></td>
                <td><span class="badge badge-gold">${m.result}</span></td>
                <td>
                  <select id="mStatus_${m.id}" style="padding:5px;background:var(--bg-dark);color:#fff;border:1px solid var(--border);border-radius:6px">
                    <option value="OPEN IS RUNNING" ${m.status === "OPEN IS RUNNING" ? "selected" : ""}>OPEN IS RUNNING</option>
                    <option value="CLOSE IS RUNNING" ${m.status === "CLOSE IS RUNNING" ? "selected" : ""}>CLOSE IS RUNNING</option>
                    <option value="CLOSED FOR TODAY" ${m.status === "CLOSED FOR TODAY" ? "selected" : ""}>CLOSED FOR TODAY</option>
                  </select>
                </td>
                <td><span class="badge ${m.is_running ? "badge-green" : "badge-red"}">${m.is_running ? "RUNNING" : "CLOSED"}</span></td>
                <td>
                  <button class="btn-sm btn-green" onclick="saveMarketRow(${m.id})">Save</button>
                  <button class="btn-sm btn-purple" onclick="toggleMarketRunning(${m.id}, ${!m.is_running})">${m.is_running ? "Close" : "Open"}</button>
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

async function addNewMarket() {
  const name = document.getElementById("newMktName").value.trim().toUpperCase();
  const open_time = document.getElementById("newMktOpen").value.trim();
  const close_time = document.getElementById("newMktClose").value.trim();
  if (!name || !open_time || !close_time) return showAdmToast("सभी फ़ील्ड भरें", true);

  try {
    await window.YoloDB.insert("markets", {
      name,
      open_time,
      close_time,
      result: "***-**-***",
      status: "OPEN IS RUNNING",
      is_running: true,
      sort_order: ADM.markets.length + 1
    });
    showAdmToast(`${name} जोड़ा गया!`);
    await refreshAllAdminData();
  } catch (err) {
    showAdmToast(err.message, true);
  }
}

async function saveMarketRow(id) {
  const open_time = document.getElementById(`mOpen_${id}`).value.trim();
  const close_time = document.getElementById(`mClose_${id}`).value.trim();
  const status = document.getElementById(`mStatus_${id}`).value;
  const is_running = status !== "CLOSED FOR TODAY";

  try {
    await window.YoloDB.update("markets", `id=eq.${id}`, { open_time, close_time, status, is_running });
    showAdmToast("मार्केट अपडेट हो गया!");
    await refreshAllAdminData();
  } catch (err) {
    showAdmToast(err.message, true);
  }
}

async function toggleMarketRunning(id, nextRun) {
  try {
    await window.YoloDB.update("markets", `id=eq.${id}`, {
      is_running: nextRun,
      status: nextRun ? "OPEN IS RUNNING" : "CLOSED FOR TODAY"
    });
    showAdmToast("मार्केट स्टेटस बदला गया!");
    await refreshAllAdminData();
  } catch (err) {
    showAdmToast(err.message, true);
  }
}

function digitSumLast(panaStr) {
  const digits = String(panaStr || "").replace(/\D/g, "").split("").map(Number);
  if (!digits.length) return "*";
  const sum = digits.reduce((a, b) => a + b, 0);
  return String(sum % 10);
}

function renderResultsTab() {
  document.getElementById("tab-results").innerHTML = `
    <div class="panel-card">
      <h3>🏆 रिजल्ट घोषित करें (Automatic Winning Calculation)</h3>
      <div class="form-grid-3">
        <div class="field">
          <label>Select Market</label>
          <select id="resMarketSelect">
            ${ADM.markets.map(m => `<option value="${m.name}">${m.name} (${m.result})</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label>Open Pana (3 Digit, e.g. 127)</label>
          <input type="text" id="resOpenPana" maxlength="3" placeholder="127 या ***" />
        </div>
        <div class="field">
          <label>Close Pana (3 Digit, e.g. 156)</label>
          <input type="text" id="resClosePana" maxlength="3" placeholder="156 या ***" />
        </div>
      </div>
      <button class="btn-primary" style="max-width:280px;margin-top:10px" onclick="declareResultAndSettle()">Declare Result & Calculate Wins</button>
    </div>
  `;
}

async function declareResultAndSettle() {
  const marketName = document.getElementById("resMarketSelect").value;
  const openPana = document.getElementById("resOpenPana").value.trim();
  const closePana = document.getElementById("resClosePana").value.trim();

  const openAnk = openPana.length === 3 && /^\d{3}$/.test(openPana) ? digitSumLast(openPana) : "*";
  const closeAnk = closePana.length === 3 && /^\d{3}$/.test(closePana) ? digitSumLast(closePana) : "*";
  const jodi = (openAnk !== "*" && closeAnk !== "*") ? `${openAnk}${closeAnk}` : "**";
  const finalResult = `${openPana.length === 3 ? openPana : "***"}-${openAnk}${closeAnk}-${closePana.length === 3 ? closePana : "***"}`;

  const rates = (ADM.settings && ADM.settings.game_rates) || {
    SINGLE: 9.5, JODI: 95, SINGLE_PANA: 140, DOUBLE_PANA: 280, TRIPLE_PANA: 700, HALF_SANGAM: 1000, FULL_SANGAM: 10000
  };

  try {
    await window.YoloDB.update("markets", `name=eq.${encodeURIComponent(marketName)}`, {
      result: finalResult,
      status: closePana.length === 3 ? "CLOSED FOR TODAY" : "CLOSE IS RUNNING",
      is_running: closePana.length !== 3
    });

    const pendingBids = await window.YoloDB.select(
      "bids",
      `market_name=eq.${encodeURIComponent(marketName)}&status=eq.PENDING&select=*`
    );

    let winCount = 0;
    for (const b of pendingBids) {
      const gType = String(b.game_type || "").toUpperCase();
      const sess = String(b.session || "").toUpperCase();
      const dig = String(b.digit || "").trim();
      const pts = Number(b.points || 0);

      let isWin = false;
      let rate = 0;

      if (gType.includes("SINGLE") && !gType.includes("PANA")) {
        if (sess === "OPEN" && openAnk !== "*" && dig === openAnk) { isWin = true; rate = Number(rates.SINGLE || 9.5); }
        if (sess === "CLOSE" && closeAnk !== "*" && dig === closeAnk) { isWin = true; rate = Number(rates.SINGLE || 9.5); }
      } else if (gType.includes("JODI")) {
        if (jodi !== "**" && dig === jodi) { isWin = true; rate = Number(rates.JODI || 95); }
      } else if (gType.includes("PANA")) {
        const matchedPana = (sess === "OPEN" && dig === openPana) || (sess === "CLOSE" && dig === closePana);
        if (matchedPana) {
          isWin = true;
          if (gType.includes("TRIPLE")) rate = Number(rates.TRIPLE_PANA || 700);
          else if (gType.includes("DOUBLE")) rate = Number(rates.DOUBLE_PANA || 280);
          else rate = Number(rates.SINGLE_PANA || 140);
        }
      }

      if (isWin && rate > 0) {
        winCount++;
        const winAmt = Number((pts * rate).toFixed(2));
        await window.YoloDB.update("bids", `id=eq.${b.id}`, { status: "WIN", win_amount: winAmt });

        const uRows = await window.YoloDB.select("app_users", `user_id=eq.${b.user_id}&select=*`);
        if (uRows.length) {
          const newBal = Number((Number(uRows[0].wallet_balance || 0) + winAmt).toFixed(2));
          await window.YoloDB.update("app_users", `user_id=eq.${b.user_id}`, { wallet_balance: newBal });
          await window.YoloDB.insert("wallet_transactions", {
            user_id: b.user_id,
            title: "Bid Winning",
            subtitle: `${marketName} • ${b.game_type} (${dig})`,
            amount: winAmt,
            tx_type: "credit",
            closing_balance: newBal
          });
        }
      } else if (closePana.length === 3) {
        await window.YoloDB.update("bids", `id=eq.${b.id}`, { status: "LOSS", win_amount: 0 });
      }
    }

    showAdmToast(`Result ${finalResult} Live! Winners settled: ${winCount}`);
    await refreshAllAdminData();
  } catch (err) {
    showAdmToast("Result Error: " + err.message, true);
  }
}

function renderLoadTab() {
  const defaultMkt = ADM.markets[0]?.name || "SRIDEVI";
  document.getElementById("tab-load").innerHTML = `
    <div class="panel-card">
      <h3>📈 0–9 Ank & Digit Load</h3>
      <div class="form-grid-3" style="margin-bottom:14px">
        <div class="field">
          <label>Filter by Market</label>
          <select id="loadMktSelect" onchange="updateLoadGrid()">
            <option value="ALL">ALL MARKETS</option>
            ${ADM.markets.map(m => `<option value="${m.name}" ${m.name === defaultMkt ? "selected" : ""}>${m.name}</option>`).join("")}
          </select>
        </div>
      </div>
      <div id="loadBoxesGrid" class="load-grid"></div>
    </div>
  `;
  updateLoadGrid();
}

function updateLoadGrid() {
  const selMkt = document.getElementById("loadMktSelect")?.value || "ALL";
  const filtered = selMkt === "ALL" ? ADM.bids : ADM.bids.filter(b => b.market_name === selMkt);

  const ankLoad = {};
  for (let d = 0; d <= 9; d++) ankLoad[String(d)] = { amt: 0, cnt: 0 };

  filtered.forEach(b => {
    const key = String(b.digit || "").slice(-1);
    if (ankLoad[key]) {
      ankLoad[key].amt += Number(b.points || 0);
      ankLoad[key].cnt += 1;
    }
  });

  document.getElementById("loadBoxesGrid").innerHTML = Object.keys(ankLoad).map(k => `
    <div class="load-box">
      <div class="load-digit">ANK ${k}</div>
      <div class="load-amt">${fmtINR(ankLoad[k].amt)}</div>
      <div class="load-cnt">${ankLoad[k].cnt} bids</div>
    </div>
  `).join("");
}

function renderFundsTab() {
  document.getElementById("tab-funds").innerHTML = `
    <div class="panel-card">
      <h3>💳 Deposit & Withdraw Requests</h3>
      <div class="table-wrap">
        <table class="adm-tbl">
          <thead><tr><th>User ID</th><th>Type</th><th>Amount</th><th>Method / UTR</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            ${ADM.funds.map(f => `
              <tr>
                <td><b>#${f.user_id}</b></td>
                <td>${f.req_type}</td>
                <td><b>${fmtINR(f.amount)}</b></td>
                <td>${f.method} ${f.utr_number ? "• UTR: " + f.utr_number : ""}</td>
                <td><span class="badge ${f.status === "SUCCESS" ? "badge-green" : f.status === "REJECTED" ? "badge-red" : "badge-gold"}">${f.status}</span></td>
                <td>
                  ${f.status === "PENDING" ? `
                    <button class="btn-sm btn-green" onclick="processFundRequest('${f.id}', 'SUCCESS')">Approve</button>
                    <button class="btn-sm btn-red" onclick="processFundRequest('${f.id}', 'REJECTED')">Reject</button>
                  ` : "Done"}
                </td>
              </tr>
            `).join("") || `<tr><td colspan="6">कोई रिक्वेस्ट नहीं है</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

async function processFundRequest(reqId, nextStatus) {
  try {
    const rows = await window.YoloDB.select("fund_requests", `id=eq.${reqId}&select=*`);
    if (!rows.length) return;
    const req = rows[0];
    if (req.status !== "PENDING") return showAdmToast("यह रिक्वेस्ट पहले ही प्रोसेस हो चुकी है", true);

    await window.YoloDB.update("fund_requests", `id=eq.${reqId}`, { status: nextStatus });

    const uRows = await window.YoloDB.select("app_users", `user_id=eq.${req.user_id}&select=*`);
    if (uRows.length) {
      const curBal = Number(uRows[0].wallet_balance || 0);
      const amt = Number(req.amount || 0);

      if (req.req_type === "DEPOSIT" && nextStatus === "SUCCESS") {
        const newBal = Number((curBal + amt).toFixed(2));
        await window.YoloDB.update("app_users", `user_id=eq.${req.user_id}`, { wallet_balance: newBal });
        await window.YoloDB.insert("wallet_transactions", {
          user_id: req.user_id,
          title: "Money Added",
          subtitle: `Approved (${req.utr_number || req.method})`,
          amount: amt,
          tx_type: "credit",
          closing_balance: newBal
        });
      } else if (req.req_type === "WITHDRAW" && nextStatus === "REJECTED") {
        const newBal = Number((curBal + amt).toFixed(2));
        await window.YoloDB.update("app_users", `user_id=eq.${req.user_id}`, { wallet_balance: newBal });
        await window.YoloDB.insert("wallet_transactions", {
          user_id: req.user_id,
          title: "Withdraw Refund",
          subtitle: "Rejected by Admin",
          amount: amt,
          tx_type: "credit",
          closing_balance: newBal
        });
      }
    }

    showAdmToast(`Request ${nextStatus}`);
    await refreshAllAdminData();
  } catch (err) {
    showAdmToast(err.message, true);
  }
}

function renderUsersTab() {
  document.getElementById("tab-users").innerHTML = `
    <div class="panel-card">
      <h3>👥 Users & Wallet Control</h3>
      <div class="table-wrap">
        <table class="adm-tbl">
          <thead><tr><th>User ID</th><th>Name</th><th>Mobile</th><th>MPIN</th><th>Wallet</th><th>Status</th><th>Add/Deduct ₹</th></tr></thead>
          <tbody>
            ${ADM.users.map(u => `
              <tr>
                <td><b>#${u.user_id}</b></td>
                <td>${u.full_name}</td>
                <td>${u.mobile}</td>
                <td><span class="badge badge-gold">${u.mpin}</span></td>
                <td><b>${fmtINR(u.wallet_balance)}</b></td>
                <td><span class="badge ${u.status === "ACTIVE" ? "badge-green" : "badge-red"}">${u.status}</span></td>
                <td>
                  <input type="number" id="adjAmt_${u.user_id}" placeholder="₹" style="width:72px;padding:5px;background:var(--bg-dark);color:#fff;border:1px solid var(--border);border-radius:6px" />
                  <button class="btn-sm btn-green" onclick="adjustUserWallet(${u.user_id}, 'ADD')">+ Add</button>
                  <button class="btn-sm btn-red" onclick="adjustUserWallet(${u.user_id}, 'SUB')">- Deduct</button>
                </td>
              </tr>
            `).join("") || `<tr><td colspan="7">कोई यूज़र नहीं मिला</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

async function adjustUserWallet(userId, mode) {
  const amt = Number(document.getElementById(`adjAmt_${userId}`)?.value || 0);
  if (!amt || amt <= 0) return showAdmToast("सही राशि डालें", true);

  try {
    const rows = await window.YoloDB.select("app_users", `user_id=eq.${userId}&select=*`);
    if (!rows.length) return;
    const curBal = Number(rows[0].wallet_balance || 0);
    const newBal = mode === "ADD" ? Number((curBal + amt).toFixed(2)) : Math.max(0, Number((curBal - amt).toFixed(2)));

    await window.YoloDB.update("app_users", `user_id=eq.${userId}`, { wallet_balance: newBal });
    await window.YoloDB.insert("wallet_transactions", {
      user_id: userId,
      title: mode === "ADD" ? "Admin Credit" : "Admin Debit",
      subtitle: "Updated by Master Admin",
      amount: amt,
      tx_type: mode === "ADD" ? "credit" : "debit",
      closing_balance: newBal
    });

    showAdmToast("यूज़र वॉलेट अपडेट हो गया!");
    await refreshAllAdminData();
  } catch (err) {
    showAdmToast(err.message, true);
  }
}

function renderBidsTab() {
  document.getElementById("tab-bids").innerHTML = `
    <div class="panel-card">
      <h3>📝 All User Bids</h3>
      <div class="table-wrap">
        <table class="adm-tbl">
          <thead><tr><th>User ID</th><th>Market</th><th>Game</th><th>Session</th><th>Digit</th><th>Points</th><th>Win</th><th>Status</th></tr></thead>
          <tbody>
            ${ADM.bids.slice(0, 60).map(b => `
              <tr>
                <td>#${b.user_id}</td>
                <td><b>${b.market_name}</b></td>
                <td>${b.game_type}</td>
                <td>${b.session}</td>
                <td><b>${b.digit}</b></td>
                <td>${fmtINR(b.points)}</td>
                <td style="color:var(--green)">${fmtINR(b.win_amount)}</td>
                <td><span class="badge ${b.status === "WIN" ? "badge-green" : b.status === "LOSS" ? "badge-red" : "badge-gold"}">${b.status}</span></td>
              </tr>
            `).join("") || `<tr><td colspan="8">कोई बिड नहीं है</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderSettingsTab() {
  const s = ADM.settings || {};
  document.getElementById("tab-settings").innerHTML = `
    <div class="panel-card">
      <h3>⚙️ Live App Settings (अपडेट करते ही User App में दिखेगा)</h3>
      <div class="form-grid-3">
        <div class="field"><label>Merchant UPI ID</label><input type="text" id="setUpiId" value="${s.upi_id || ""}" /></div>
        <div class="field"><label>WhatsApp Support No</label><input type="text" id="setWhatsapp" value="${s.whatsapp_no || ""}" /></div>
        <div class="field"><label>Telegram Link</label><input type="text" id="setTelegram" value="${s.telegram_link || ""}" /></div>
        <div class="field"><label>Min Deposit (₹)</label><input type="number" id="setMinDep" value="${s.min_deposit || 100}" /></div>
        <div class="field"><label>Min Withdraw (₹)</label><input type="number" id="setMinWd" value="${s.min_withdraw || 500}" /></div>
        <div class="field"><label>QR Image URL (Optional)</label><input type="text" id="setQrUrl" value="${s.qr_image_url || ""}" /></div>
      </div>
      <div class="field" style="margin-top:10px"><label>Live Ticker Text</label><input type="text" id="setTicker" value="${s.ticker_text || ""}" /></div>
      <div class="field"><label>Notice Board Text</label><textarea id="setNotice" rows="2">${s.notice_text || ""}</textarea></div>
      <button class="btn-primary" style="max-width:240px;margin-top:8px" onclick="saveLiveAppSettings()">Save & Push to App</button>
    </div>
  `;
}

async function saveLiveAppSettings() {
  try {
    await window.YoloDB.update("app_settings", "id=eq.1", {
      upi_id: document.getElementById("setUpiId").value.trim(),
      whatsapp_no: document.getElementById("setWhatsapp").value.trim(),
      telegram_link: document.getElementById("setTelegram").value.trim(),
      min_deposit: Number(document.getElementById("setMinDep").value || 100),
      min_withdraw: Number(document.getElementById("setMinWd").value || 500),
      qr_image_url: document.getElementById("setQrUrl").value.trim(),
      ticker_text: document.getElementById("setTicker").value.trim(),
      notice_text: document.getElementById("setNotice").value.trim()
    });
    showAdmToast("Live App Settings सेव हो गईं!");
    await refreshAllAdminData();
  } catch (err) {
    showAdmToast(err.message, true);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  try {
    const raw = sessionStorage.getItem("yolo_admin_session");
    if (raw) {
      const sess = JSON.parse(raw);
      if (sess && sess.username && (Date.now() - Number(sess.ts || 0)) < 12 * 3600 * 1000) {
        ADM.loggedIn = true;
        ADM.adminUser = sess;
        document.getElementById("adminLoginScreen").classList.add("hidden");
        document.getElementById("adminShell").classList.remove("hidden");
        refreshAllAdminData();
      }
    }
  } catch (_) {}
});


// User status actions: ACTIVE (Unlock), BLOCKED, SUSPENDED
async function setUserAccountStatus(userId, newStatus) {
  try {
    if (window.YoloDB && userId) {
      await window.YoloDB.update("app_users", `user_id=eq.${userId}`, { status: newStatus });
    }
    const u = (ADM.users || []).find(item => String(item.user_id) === String(userId));
    if (u) u.status = newStatus;
    showAdmToast(`User #${userId} status updated to ${newStatus}`);
    if (typeof renderUsersTab === "function") renderUsersTab();
  } catch (err) {
    showAdmToast(err.message || "Status update failed", true);
  }
}

// Read recorded user movements from localStorage or backend
function getRecordedUserMovements() {
  try {
    const list = JSON.parse(localStorage.getItem("yolo_user_movements") || "[]");
    return Array.isArray(list) ? list : [];
  } catch (_) {
    return [];
  }
}

// 1:00 AM daily reset & market timing auto open/close helper for Admin
function runDailyResetAndTimingSync() {
  try {
    const now = new Date();
    const mins = now.getHours() * 60 + now.getMinutes();
    if (mins >= 60 && Array.isArray(ADM.markets)) {
      ADM.markets.forEach(m => {
        if (!m.resetDoneToday) {
          m.result = "***-**-***";
          m.is_running = true;
          m.status = "OPEN IS RUNNING";
          m.resetDoneToday = true;
        }
      });
    }
  } catch (_) {}
}
