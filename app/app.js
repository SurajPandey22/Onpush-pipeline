const http = require("node:http");

const PORT = Number(process.env.PORT) || 5000;
const HOST = "0.0.0.0";
const START_TIME = Date.now();
let requestCount = 0;

function getStatusPayload() {
  const mem = process.memoryUsage();
  return {
    service: "onepush-app",
    status: "OK",
    uptimeSeconds: Math.floor((Date.now() - START_TIME) / 1000),
    nodeVersion: process.version,
    platform: `${process.platform}/${process.arch}`,
    pid: process.pid,
    port: PORT,
    memoryMB: Number((mem.rss / 1024 / 1024).toFixed(1)),
    heapMB: Number((mem.heapUsed / 1024 / 1024).toFixed(1)),
    requests: requestCount,
    startedAt: new Date(START_TIME).toISOString(),
    timestamp: new Date().toISOString()
  };
}

const HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <title>OnePush | DevOps Command Center</title>
  <style>
    :root{
      --bg:#07090f;
      --panel:rgba(17,22,36,.88);
      --panel-2:rgba(12,16,28,.95);
      --border:rgba(99,102,241,.22);
      --text:#e2e8f0;
      --muted:#94a3b8;
      --accent:#6366f1;
      --accent-2:#22d3ee;
      --ok:#22c55e;
      --warn:#f59e0b;
    }
    *{box-sizing:border-box;margin:0;padding:0}
    body{
      font-family:'Segoe UI',system-ui,-apple-system,sans-serif;
      background:
        radial-gradient(circle at 15% 15%,rgba(99,102,241,.16),transparent 35%),
        radial-gradient(circle at 85% 20%,rgba(34,211,238,.12),transparent 35%),
        linear-gradient(180deg,#07090f 0%,#0b1020 100%);
      color:var(--text);
      min-height:100vh;
      padding:28px 20px 48px;
    }
    .wrap{max-width:1080px;margin:0 auto}
    .topbar{
      display:flex;flex-wrap:wrap;gap:16px;align-items:center;justify-content:space-between;
      margin-bottom:24px;padding:18px 22px;background:var(--panel);
      border:1px solid var(--border);border-radius:16px;backdrop-filter:blur(12px);
    }
    .brand{display:flex;align-items:center;gap:14px}
    .logo{
      width:44px;height:44px;border-radius:12px;
      background:linear-gradient(135deg,var(--accent),var(--accent-2));
      display:grid;place-items:center;font-weight:800;font-size:18px;color:#fff;
      box-shadow:0 8px 24px rgba(99,102,241,.35);
    }
    .brand h1{font-size:1.35rem;font-weight:700;letter-spacing:-.02em}
    .brand p{font-size:.85rem;color:var(--muted);margin-top:2px}
    .actions{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
    .pill{
      display:inline-flex;align-items:center;gap:8px;padding:7px 14px;border-radius:999px;
      background:rgba(34,197,94,.12);border:1px solid rgba(34,197,94,.4);
      color:var(--ok);font-size:12px;font-weight:700;letter-spacing:.04em;
    }
    .dot{width:8px;height:8px;border-radius:50%;background:var(--ok);animation:pulse 1.6s infinite}
    @keyframes pulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.4;transform:scale(.82)}}
    .btn{
      border:1px solid var(--border);background:var(--panel-2);color:var(--text);
      padding:8px 14px;border-radius:10px;font-size:.85rem;font-weight:600;
      cursor:pointer;text-decoration:none;transition:all .18s ease;display:inline-flex;align-items:center;gap:6px;
    }
    .btn:hover{border-color:var(--accent-2);transform:translateY(-1px)}
    .btn.primary{background:linear-gradient(135deg,var(--accent),#4f46e5);border-color:transparent;color:#fff}
    .stats{
      display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));
      gap:14px;margin-bottom:22px;
    }
    .card{
      background:var(--panel);border:1px solid var(--border);border-radius:14px;
      padding:18px;backdrop-filter:blur(10px);
    }
    .label{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);margin-bottom:8px}
    .val{font-size:1.45rem;font-weight:700;letter-spacing:-.02em}
    .val.ok{color:var(--ok)}
    .sub{font-size:.78rem;color:var(--muted);margin-top:6px}
    .grid{display:grid;grid-template-columns:1.25fr 1fr;gap:16px;margin-bottom:22px}
    @media(max-width:860px){.grid{grid-template-columns:1fr}}
    .section-title{
      display:flex;align-items:center;justify-content:space-between;
      font-size:.82rem;text-transform:uppercase;letter-spacing:.08em;color:var(--muted);
      margin-bottom:14px;
    }
    .pipeline{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-bottom:14px}
    .stage{
      background:var(--panel-2);border:1px solid rgba(148,163,184,.18);border-radius:12px;
      padding:12px;cursor:pointer;transition:all .18s ease;text-align:left;color:var(--text);
    }
    .stage:hover,.stage.active{border-color:var(--accent-2);background:rgba(34,211,238,.08)}
    .stage .num{font-size:10px;color:var(--accent-2);font-weight:700;margin-bottom:4px}
    .stage .name{font-size:.9rem;font-weight:700}
    .stage .role{font-size:.75rem;color:var(--muted);margin-top:3px}
    .stage-detail{
      background:var(--panel-2);border:1px solid var(--border);border-radius:12px;
      padding:14px;font-size:.88rem;line-height:1.5;color:#cbd5e1;
    }
    .probe-row{display:flex;gap:10px;align-items:center;margin-bottom:14px;flex-wrap:wrap}
    .log{
      background:#05070d;border:1px solid rgba(148,163,184,.18);border-radius:12px;
      padding:12px;font-family:Consolas,monospace;font-size:.8rem;min-height:146px;max-height:190px;
      overflow-y:auto;line-height:1.55;
    }
    .log-line{display:flex;justify-content:space-between;gap:8px;border-bottom:1px solid rgba(255,255,255,.04);padding:3px 0}
    .log-line:last-child{border:none}
    .tag-ok{color:var(--ok);font-weight:700}
    .tag-err{color:#ef4444;font-weight:700}
    .ep-table{width:100%;border-collapse:collapse;font-size:.88rem}
    .ep-table td{padding:10px 6px;border-bottom:1px solid rgba(148,163,184,.12)}
    .ep-table tr:last-child td{border:none}
    .method{
      display:inline-block;padding:2px 8px;border-radius:6px;font-size:11px;font-weight:700;
      background:rgba(99,102,241,.2);color:#a5b4fc;
    }
    code{font-family:Consolas,monospace;color:#67e8f9}
  </style>
</head>
<body>
  <div class="wrap">
    <header class="topbar">
      <div class="brand">
        <div class="logo">1P</div>
        <div>
          <h1>OnePush Control Plane</h1>
          <p>Jenkins &middot; Docker &middot; Terraform &middot; Puppet &middot; Nagios</p>
        </div>
      </div>
      <div class="actions">
        <span class="pill"><span class="dot"></span><span id="live-badge">SERVICE HEALTHY</span></span>
        <a class="btn" href="/health" target="_blank">/health</a>
        <a class="btn primary" href="http://localhost:8081/nagios/" target="_blank">Open Nagios UI</a>
      </div>
    </header>

    <section class="stats">
      <div class="card">
        <div class="label">Uptime</div>
        <div class="val ok" id="uptime">0s</div>
        <div class="sub" id="started">Booting...</div>
      </div>
      <div class="card">
        <div class="label">Runtime</div>
        <div class="val" id="node-ver">Node.js</div>
        <div class="sub" id="platform">-</div>
      </div>
      <div class="card">
        <div class="label">Memory (RSS / Heap)</div>
        <div class="val" id="memory">-</div>
        <div class="sub" id="pid">PID -</div>
      </div>
      <div class="card">
        <div class="label">Handled Requests</div>
        <div class="val" id="requests">0</div>
        <div class="sub">Listening on port <span id="port">5000</span></div>
      </div>
    </section>

    <section class="grid">
      <div class="card">
        <div class="section-title">
          <span>CI/CD Architecture Flow</span>
          <span>Click a stage</span>
        </div>
        <div class="pipeline" id="pipeline">
          <button class="stage active" data-stage="jenkins">
            <div class="num">STAGE 01</div>
            <div class="name">Jenkins</div>
            <div class="role">CI/CD Trigger</div>
          </button>
          <button class="stage" data-stage="docker">
            <div class="num">STAGE 02</div>
            <div class="name">Docker</div>
            <div class="role">Build &amp; Push</div>
          </button>
          <button class="stage" data-stage="terraform">
            <div class="num">STAGE 03</div>
            <div class="name">Terraform</div>
            <div class="role">AWS EC2 + SG</div>
          </button>
          <button class="stage" data-stage="puppet">
            <div class="num">STAGE 04</div>
            <div class="name">Puppet</div>
            <div class="role">VM Config</div>
          </button>
          <button class="stage" data-stage="nagios">
            <div class="num">STAGE 05</div>
            <div class="name">Nagios</div>
            <div class="role">/health Alerting</div>
          </button>
        </div>
        <div class="stage-detail" id="stage-detail">
          <strong>Jenkins (Jenkinsfile):</strong> Automatically checks out the repository on push, authenticates using Jenkins Credentials, builds &amp; pushes the Node.js container, runs Terraform with idempotent import checks, and applies Puppet over SSH.
        </div>
      </div>

      <div class="card">
        <div class="section-title">
          <span>Live Health Probe</span>
          <span id="last-latency">-</span>
        </div>
        <div class="probe-row">
          <button class="btn primary" id="probe-btn" type="button">Ping /health Now</button>
          <button class="btn" id="clear-btn" type="button">Clear Log</button>
        </div>
        <div class="log" id="probe-log"></div>
      </div>
    </section>

    <section class="card">
      <div class="section-title">
        <span>Active Service Endpoints</span>
        <span>Zero-dependency Node.js HTTP</span>
      </div>
      <table class="ep-table">
        <tr>
          <td><span class="method">GET</span></td>
          <td><code>/</code></td>
          <td>Interactive OnePush DevOps Dashboard</td>
          <td style="text-align:right"><span class="tag-ok">200 HTML</span></td>
        </tr>
        <tr>
          <td><span class="method">GET</span></td>
          <td><code>/health</code></td>
          <td>Plain-text health endpoint polled by Nagios</td>
          <td style="text-align:right"><span class="tag-ok">200 OK</span></td>
        </tr>
        <tr>
          <td><span class="method">GET</span></td>
          <td><code>/api/status</code></td>
          <td>Live runtime &amp; memory telemetry JSON</td>
          <td style="text-align:right"><span class="tag-ok">200 JSON</span></td>
        </tr>
      </table>
    </section>
  </div>

  <script>
    const stageInfo = {
      jenkins: "<strong>Jenkins (Jenkinsfile):</strong> Automatically checks out the repository on push, authenticates using Jenkins Credentials, builds &amp; pushes the Node.js container, runs Terraform with idempotent import checks, and applies Puppet over SSH.",
      docker: "<strong>Docker (node:22-alpine):</strong> Packages the zero-dependency Node.js HTTP server into a minimal image tagged with build number and commit SHA, pushed to Docker Hub.",
      terraform: "<strong>Terraform (AWS EC2 t2.micro):</strong> Provisions one Ubuntu 22.04 VM and a security group opening ports 22 (SSH), 80 (HTTP), and 5666 (NRPE).",
      puppet: "<strong>Puppet (site.pp):</strong> Runs idempotently via <code>puppet apply --detailed-exitcodes</code> to install Docker, launch <code>onepush-app</code> with <code>--restart always</code>, and configure Nagios NRPE.",
      nagios: "<strong>Nagios (webapp.cfg):</strong> Polls <code>GET /health</code> every minute expecting <code>200 OK</code> and triggers alerts if the container stops or fails."
    };

    document.querySelectorAll(".stage").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".stage").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        document.getElementById("stage-detail").innerHTML = stageInfo[btn.dataset.stage];
      });
    });

    function fmtUptime(sec) {
      const h = Math.floor(sec / 3600);
      const m = Math.floor((sec % 3600) / 60);
      const s = sec % 60;
      return h > 0 ? h + "h " + m + "m " + s + "s" : m + "m " + s + "s";
    }

    async function refreshStatus() {
      try {
        const res = await fetch("/api/status");
        const data = await res.json();
        document.getElementById("uptime").textContent = fmtUptime(data.uptimeSeconds);
        document.getElementById("started").textContent = "Started " + new Date(data.startedAt).toLocaleTimeString();
        document.getElementById("node-ver").textContent = data.nodeVersion;
        document.getElementById("platform").textContent = data.platform;
        document.getElementById("memory").textContent = data.memoryMB + " / " + data.heapMB + " MB";
        document.getElementById("pid").textContent = "PID " + data.pid;
        document.getElementById("requests").textContent = data.requests;
        document.getElementById("port").textContent = data.port;
      } catch (e) {
        document.getElementById("live-badge").textContent = "DISCONNECTED";
      }
    }

    async function probeHealth() {
      const log = document.getElementById("probe-log");
      const t0 = performance.now();
      try {
        const res = await fetch("/health");
        const text = await res.text();
        const ms = (performance.now() - t0).toFixed(1);
        document.getElementById("last-latency").textContent = ms + " ms";
        const row = document.createElement("div");
        row.className = "log-line";
        row.innerHTML = "<span>[" + new Date().toLocaleTimeString() + "] GET /health -> " + res.status + " " + text + "</span><span class='tag-ok'>" + ms + " ms</span>";
        log.prepend(row);
      } catch (err) {
        const row = document.createElement("div");
        row.className = "log-line";
        row.innerHTML = "<span>[" + new Date().toLocaleTimeString() + "] GET /health -> FAILED</span><span class='tag-err'>ERR</span>";
        log.prepend(row);
      }
    }

    document.getElementById("probe-btn").addEventListener("click", probeHealth);
    document.getElementById("clear-btn").addEventListener("click", () => {
      document.getElementById("probe-log").innerHTML = "";
    });

    refreshStatus();
    probeHealth();
    setInterval(refreshStatus, 2000);
  </script>
</body>
</html>`;

const server = http.createServer((req, res) => {
  requestCount += 1;
  const urlPath = (req.url || "/").split("?")[0];

  if (req.method === "GET" && urlPath === "/health") {
    res.writeHead(200, { "Content-Type": "text/plain" });
    res.end("OK");
    return;
  }

  if (req.method === "GET" && urlPath === "/api/status") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify(getStatusPayload()));
    return;
  }

  if (req.method === "GET" && urlPath === "/") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(HTML);
    return;
  }

  res.writeHead(404, { "Content-Type": "text/plain" });
  res.end("Not Found\n");
});

server.listen(PORT, HOST, () => {
  console.log(`OnePush listening on http://${HOST}:${PORT}`);
});

function shutdown() {
  server.close(() => process.exit(0));
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
