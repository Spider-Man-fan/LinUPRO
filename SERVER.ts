// server.ts
import express from "express";
import { spawn } from "child_process";
import path from "path";
import os from "os";
import { WebSocketServer } from "ws";
import https from "https";

let HOST = "0.0.0.0"; // Listen on all interfaces so LAN/public access works
let PORT = 5050;
let isolatedMode = false;
let terminalProcess: any = null;
let pyCharmDetected = false;

const app = express();

// Serve static files (optional for CSS/JS)
app.use(express.static(path.join(process.cwd(), "public")));

// Detect PyCharm environment
function detectPyCharm() {
    const envVars = Object.keys(process.env).join(" ").toLowerCase();
    if (envVars.includes("pycharm")) {
        pyCharmDetected = true;
        console.log("🔹 PyCharm environment detected — enabling IDE-friendly output.");
    }
}
detectPyCharm();

// Get LAN IP
function getLanIP(): string {
    const nets = os.networkInterfaces();
    for (const name of Object.keys(nets)) {
        for (const net of nets[name]!) {
            if (net.family === "IPv4" && !net.internal) {
                return net.address;
            }
        }
    }
    return "Unknown";
}

// Get Public IP (async)
function getPublicIP(): Promise<string> {
    return new Promise((resolve) => {
        https.get("https://api.ipify.org", (res) => {
            let data = "";
            res.on("data", chunk => data += chunk);
            res.on("end", () => resolve(data.trim()));
        }).on("error", () => resolve("Unknown"));
    });
}

// Serve control UI
app.get("/", async (req, res) => {
    const lanIP = getLanIP();
    const publicIP = await getPublicIP();

    res.send(`
        <html>
        <head><title>Linterminal Control</title></head>
        <body>
            <h2>Linterminal Server Control</h2>
            ${pyCharmDetected ? "<p style='color:blue'>PyCharm Mode Active</p>" : ""}
            <p><b>LAN IP:</b> ${lanIP}:${PORT}</p>
            <p><b>Public IP:</b> ${publicIP}:${PORT}</p>
            <button onclick="fetch('/tasKMQ').then(()=>alert('Isolated mode enabled!'))">
                Enable Isolated Network Mode
            </button>
            <button onclick="fetch('/disableIsolated').then(()=>alert('Isolated mode disabled!'))">
                Disable Isolated Network Mode
            </button>
            <button onclick="fetch('/startTerminal').then(()=>alert('Terminal started!'))">
                Start Terminal
            </button>
            <button onclick="fetch('/stopTerminal').then(()=>alert('Terminal stopped!'))">
                Stop Terminal
            </button>
            <button onclick="fetch('/myip').then(res=>res.text()).then(ip=>alert('Your IP: ' + ip))">
                Show My IP
            </button>
            <hr>
            <h3>Live Terminal Output:</h3>
            <pre id="output" style="background:#000;color:#0f0;padding:10px;height:300px;overflow:auto;"></pre>
            <script>
                const ws = new WebSocket("ws://" + location.host);
                ws.onmessage = (event) => {
                    const outputElem = document.getElementById("output");
                    outputElem.textContent += event.data;
                    outputElem.scrollTop = outputElem.scrollHeight;
                };
            </script>
        </body>
        </html>
    `);
});

// Enable isolated mode
app.get("/tasKMQ", (req, res) => {
    isolatedMode = true;
    console.log("✅ Isolated mode enabled.");
    res.send("Isolated mode enabled.");
});

// Disable isolated mode
app.get("/disableIsolated", (req, res) => {
    isolatedMode = false;
    console.log("❌ Isolated mode disabled.");
    res.send("Isolated mode disabled.");
});

// Show client IP
app.get("/myip", (req, res) => {
    let ip = req.headers["x-forwarded-for"] || req.socket.remoteAddress || "";
    if (typeof ip === "string" && ip.startsWith("::ffff:")) {
        ip = ip.replace("::ffff:", "");
    }
    res.send(ip.toString());
});

// Start terminal process
app.get("/startTerminal", (req, res) => {
    if (terminalProcess) {
        return res.send("Terminal already running.");
    }

    const shell = os.platform() === "win32" ? "cmd.exe" : "bash";
    terminalProcess = spawn(shell, [], {
        cwd: path.resolve(process.cwd()),
        env: { ...process.env, ISOLATED_MODE: isolatedMode ? "1" : "0" }
    });

    terminalProcess.stdout.on("data", (data: Buffer) => {
        broadcast(data.toString());
    });

    terminalProcess.stderr.on("data", (data: Buffer) => {
        broadcast("[ERR] " + data.toString());
    });

    terminalProcess.on("exit", (code: number) => {
        broadcast(`\n[TERMINAL EXITED] Code: ${code}\n`);
        terminalProcess = null;
    });

    res.send(`Terminal started using ${shell}`);
});

// Stop terminal process
app.get("/stopTerminal", (req, res) => {
    if (!terminalProcess) {
        return res.send("No terminal running.");
    }
    terminalProcess.kill();
    terminalProcess = null;
    broadcast("\n[TERMINAL STOPPED]\n");
    res.send("Terminal stopped.");
});

// Start HTTP server
const server = app.listen(PORT, HOST, () => {
    console.log(`🚀 Server running at http://${HOST}:${PORT}`);
    console.log(`📡 LAN IP: ${getLanIP()}:${PORT}`);
    getPublicIP().then(ip => console.log(`🌍 Public IP: ${ip}:${PORT}`));
});

// WebSocket server for live output
const wss = new WebSocketServer({ server });

function broadcast(message: string) {
    wss.clients.forEach(client => {
        if (client.readyState === 1) { // OPEN
            client.send(message);
        }
    });
}
