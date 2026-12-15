/* =========================================================================
   YOLO MATKA - SUPABASE CONNECTION & LIVE SYNC CLIENT
   ========================================================================= */
const SUPABASE_URL = "https://grdxxaoaejbtmnjkskkg.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_K5Lq0bgzkZOQEaF9aaeJ4g_MoVhdLg2";

function getSupabaseHeaders() {
  return {
    "Content-Type": "application/json",
    "apikey": SUPABASE_PUBLISHABLE_KEY,
    "Authorization": `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
    "Prefer": "return=representation"
  };
}

async function sbSelect(table, query = "") {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}${query ? `?${query}` : ""}`, {
    method: "GET",
    headers: getSupabaseHeaders()
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || data.error || `Failed to load ${table}`);
  return Array.isArray(data) ? data : [];
}

async function sbInsert(table, payload) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
    method: "POST",
    headers: getSupabaseHeaders(),
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || data.error || `Failed to insert into ${table}`);
  return data;
}

async function sbUpdate(table, matchQuery, payload) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${matchQuery}`, {
    method: "PATCH",
    headers: getSupabaseHeaders(),
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || data.error || `Failed to update ${table}`);
  return data;
}

async function sbDelete(table, matchQuery) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${matchQuery}`, {
    method: "DELETE",
    headers: getSupabaseHeaders()
  });
  if (!res.ok) {
    let errMsg = `Failed to delete from ${table}`;
    try {
      const errData = await res.json();
      errMsg = errData.message || errData.error || errMsg;
    } catch (_) {}
    throw new Error(errMsg);
  }
  return true;
}

window.YoloDB = {
  url: SUPABASE_URL,
  key: SUPABASE_PUBLISHABLE_KEY,
  select: sbSelect,
  insert: sbInsert,
  update: sbUpdate,
  remove: sbDelete
};
