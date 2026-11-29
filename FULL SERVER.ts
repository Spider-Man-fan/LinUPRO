import express from "express";
import { spawn } from "child_process";
import path from "path";
import os from "os";
import { WebSocketServer } from "ws";
import https from "https";
import nodemailer from "nodemailer";

let HOST = "0.0.0.0";
let PORT = 5050;
let isolatedMode = false;
let terminalProcess: any = null;
let pyCharmDetected = false;
let libMembers: string[] = [];

const app = express();
app.use(express.static(path.join(process.cwd(), "public")));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Detect PyCharm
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

// Get Public IP
function getPublicIP(): Promise<string> {
    return new Promise((resolve) => {
        https.get("https://api.ipify.org", (res) => {
            let data = "";
            res.on("data", chunk => data += chunk);
            res.on("end", () => resolve(data.trim()));
        }).on("error", () => resolve("Unknown"));
    });
}

// Broadcast WS
function broadcast(message: string) {
    wss.clients.forEach(client => {
        if (client.readyState === 1) {
            client.send(message);
        }
    });
}

// UI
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
            <button onclick="fetch('/tasKMQ').then(()=>alert('Isolated mode enabled!'))">Enable Isolated Network Mode</button>
            <button onclick="fetch('/disableIsolated').then(()=>alert('Isolated mode disabled!'))">Disable Isolated Network Mode</button>
            <button onclick="fetch('/startTerminal').then(()=>alert('Terminal started!'))">Start Terminal</button>
            <button onclick="fetch('/stopTerminal').then(()=>alert('Terminal stopped!'))">Stop Terminal</button>
            <button onclick="fetch('/myip').then(res=>res.text()).then(ip=>alert('Your IP: ' + ip))">Show My IP</button>
            <button onclick="fetch('/pshd4md').then(()=>alert('PSHD4MD executed!'))">PSHD4MD (TTK4)</button>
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
            <hr>
            <h3>LIB Developer Program</h3>
            <form id="libForm">
                <input type="email" name="email" placeholder="Enter your email" required>
                <button type="submit">Join LIB</button>
            </form>
            <div id="opslSection" style="display:none;">
                <hr>
                <h3>OPSL Multi-Language Playground</h3>
                <select id="lang">
                    <option value="bash">Bash</option>
                    <option value="html">HTML</option>
                    <option value="css">CSS</option>
                    <option value="javascript">JavaScript</option>
                    <option value="java">Java</option>
                    <option value="typescript">TypeScript</option>
                    <option value="python">Python</option>
                </select>
                <br><br>
                <textarea id="code" rows="10" cols="50" placeholder="Write your code here..."></textarea>
                <br>
                <button onclick="runOPSL()">Run Code</button>
                <pre id="opslOutput" style="background:#000;color:#0f0;padding:10px;height:200px;overflow:auto;"></pre>
            </div>
            <div id="libKlmSection" style="display:none;">
                <hr>
                <h3>LIB-KLM Extended Warranty</h3>
                <button onclick="requestLibKlm()">Request Extended Warranty</button>
            </div>
            <script>
                document.getElementById("libForm").addEventListener("submit", async (e) => {
                    e.preventDefault();
                    const email = e.target.email.value;
                    const res = await fetch("/lib", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ email })
                    });
                    const msg = await res.text();
                    alert(msg);
                    if (msg.includes("Thank you")) {
                        document.getElementById("opslSection").style.display = "block";
                        document.getElementById("libKlmSection").style.display = "block";
                    }
                });
                async function runOPSL() {
                    const lang = document.getElementById("lang").value;
                    const code = document.getElementById("code").value;
                    const res = await fetch("/opsl", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ lang, code })
                    });
                    const output = await res.text();
                    document.getElementById("opslOutput").textContent = output;
                }
                function requestLibKlm() {
                    const email = prompt("Enter your LIB registered email:");
                    fetch("/lib-klm", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ email })
                    })
                    .then(res =>
