const http = require("http");
const port = Number(process.env.PORT) || 3000;
function clientIp(req) {
  const raw = req.headers["cf-connecting-ip"] || req.headers["x-real-ip"] ||
    (req.headers["x-forwarded-for"] || "").split(",")[0] || req.socket.remoteAddress || "";
  return String(raw).trim().replace(/^::ffff:/, "");
}
function sendJson(res, code, obj) {
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(obj, null, 2));
}
const HTML = `<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>IP 查询</title>
<style>body{font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;background:#0b1020;color:#eef2ff;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;box-sizing:border-box}
.card{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);border-radius:20px;padding:28px;max-width:640px;width:100%}
.ip{font-size:clamp(26px,5vw,40px);font-weight:700;word-break:break-all;margin:8px 0 20px}
.k{color:#94a3b8;font-size:13px}.v{font-size:15px;margin-bottom:12px;word-break:break-word}
input{width:70%;padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.2);background:rgba(0,0,0,.3);color:#fff}
button{padding:10px 16px;border-radius:10px;border:none;background:#38bdf8;font-weight:600;cursor:pointer}</style></head>
<body><div class="card"><div class="k">当前查询 IP</div><div class="ip" id="ip">检测中…</div>
<div><input id="q" placeholder="输入 IPv4 / IPv6 查询（留空查本机）"> <button onclick="query()">查询</button></div>
<div style="margin-top:20px">
<div class="k">国家 / 地区</div><div class="v" id="country">-</div>
<div class="k">省 / 城市</div><div class="v" id="city">-</div>
<div class="k">运营商</div><div class="v" id="isp">-</div>
<div class="k">AS / 组织</div><div class="v" id="asn">-</div>
<div class="k">时区</div><div class="v" id="tz">-</div></div></div>
<script>
async function query(){
  const v=document.getElementById('q').value.trim();
  const r=await fetch('/api/ip'+(v?'?ip='+encodeURIComponent(v):''));
  const d=await r.json();
  document.getElementById('ip').textContent=d.ip||'未知';
  const g=d.geo||{};
  document.getElementById('country').textContent=g.country||'-';
  document.getElementById('city').textContent=[g.region,g.city].filter(Boolean).join(' / ')||'-';
  document.getElementById('isp').textContent=g.isp||'-';
  document.getElementById('asn').textContent=g.as||'-';
  document.getElementById('tz').textContent=g.timezone||'-';
}
query();
</script></body></html>`;
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/health") {
    return sendJson(res, 200, { ok: true, uptimeSec: Math.floor(process.uptime()) });
  }
  if (url.pathname === "/api/ip") {
    const q = (url.searchParams.get("ip") || "").trim();
    if (q && !/^[a-fA-F0-9.:]+$/.test(q)) return sendJson(res, 400, { error: "invalid ip" });
    const ip = q || clientIp(req);
    let geo = null;
    try {
      const r = await fetch(`http://ip-api.com/json/${encodeURIComponent(ip)}?lang=zh-CN&fields=status,country,regionName,city,isp,as,timezone`, { signal: AbortSignal.timeout(5000) });
      const info = await r.json();
      if (info.status === "success") {
        geo = { country: info.country, region: info.regionName, city: info.city, isp: info.isp, as: info.as, timezone: info.timezone };
      }
    } catch {}
    return sendJson(res, 200, { ip, geo, time: new Date().toISOString() });
  }
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(HTML);
});
server.listen(port, "0.0.0.0", () => console.log(`Listening on 0.0.0.0:${port}`));
