import express, { Express } from "express";
import path from "node:path";
import slackRouter from "./routes/slack.js";
import secretsRouter from "./routes/secrets.js";

const app: Express = express();

// Custom body parsing verify function to capture raw body buffer for Slack signature verification
const rawBodySaver = (req: any, res: any, buf: Buffer, encoding: string) => {
  if (buf && buf.length) {
    req.rawBody = buf;
  }
};

app.use(express.json({ verify: rawBodySaver }));
app.use(express.urlencoded({ extended: true, verify: rawBodySaver }));

// Serve static assets from src/public
const publicPath = path.join(process.cwd(), "src", "public");
app.use(express.static(publicPath, { index: false }));

// API Routes
app.use("/v1/slack", slackRouter);
app.use("/v1/secrets", secretsRouter);

// Secret reveal web UI route
app.get("/secrets/:id", (req, res) => {
  res.sendFile(path.join(publicPath, "index.html"));
});

// Root route
app.get("/", (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>SafetyVue Vault - Secure Ephemeral Link Vault for Slack</title>
      <meta name="slack-app-id" content="A0BCNQRFQ1G">
      <link rel="icon" type="image/x-icon" href="/favicon.ico">
      <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;600;700&family=JetBrains+Mono:wght@400;500;700&display=swap" rel="stylesheet">
      <style>
        :root {
          --bg-primary: #0e1118;
          --bg-card: #121520;
          --border-color: rgba(255, 255, 255, 0.08);
          --primary-color: #c0fa1e;
          --primary-hover: #a8e010;
          --text-primary: #f4f4f5;
          --text-secondary: #a1a1aa;
          --font-sans: 'Outfit', sans-serif;
          --font-mono: 'JetBrains Mono', monospace;
        }

        * {
          box-sizing: border-box;
          margin: 0;
          padding: 0;
        }

        body {
          font-family: var(--font-sans);
          background-color: var(--bg-primary);
          color: var(--text-primary);
          line-height: 1.5;
        }

        .container {
          max-width: 1000px;
          margin: 0 auto;
          padding: 40px 24px;
        }

        /* Header logo */
        .header {
          display: flex;
          justify-content: flex-start;
          align-items: center;
          margin-bottom: 80px;
        }

        .brand-title {
          font-size: 20px;
          font-weight: 700;
          letter-spacing: -0.02em;
          color: #ffffff;
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .brand-title .accent-text {
          font-weight: 400;
          color: var(--text-secondary);
        }

        .brand-logo {
          width: 32px;
          height: 32px;
          filter: drop-shadow(0 2px 8px rgba(192, 250, 30, 0.15));
        }

        /* Hero */
        .hero {
          text-align: center;
          margin-bottom: 90px;
          display: flex;
          flex-direction: column;
          align-items: center;
        }

        .hero h2 {
          font-size: 42px;
          font-weight: 700;
          letter-spacing: -0.03em;
          color: #ffffff;
          max-width: 750px;
          line-height: 1.2;
          margin-bottom: 24px;
        }

        .hero p {
          font-size: 16px;
          line-height: 1.6;
          color: var(--text-secondary);
          max-width: 620px;
          margin-bottom: 40px;
        }

        /* Buttons */
        .btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          background: var(--primary-color);
          color: #0e1118;
          font-weight: 700;
          padding: 16px 32px;
          border-radius: 4px;
          border: 1px solid var(--primary-color);
          text-decoration: none;
          font-size: 15px;
          transition: background-color 0.15s ease, border-color 0.15s ease;
          cursor: pointer;
        }

        .btn:hover {
          background: var(--primary-hover);
          border-color: var(--primary-hover);
        }

        .btn svg {
          fill: currentColor;
          width: 18px;
          height: 18px;
        }

        /* Slack Mockup Visual */
        .slack-mockup {
          width: 100%;
          max-width: 580px;
          background: var(--bg-card);
          border: 1px solid var(--border-color);
          border-radius: 4px;
          padding: 20px 24px;
          text-align: left;
          margin-top: 50px;
          box-shadow: 0 20px 50px rgba(0, 0, 0, 0.4);
        }

        .slack-input {
          font-family: var(--font-mono);
          font-size: 13px;
          color: #e4e4e7;
          margin-bottom: 14px;
          border-left: 3px solid #52525b;
          padding-left: 12px;
          word-break: break-all;
          overflow-wrap: break-word;
        }

        .slack-bot-header {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 8px;
        }

        .slack-bot-avatar {
          width: 20px;
          height: 20px;
          border-radius: 3px;
        }

        .slack-bot-name {
          font-weight: 700;
          font-size: 14px;
          color: #ffffff;
        }

        .slack-bot-badge {
          font-size: 9px;
          font-weight: 700;
          text-transform: uppercase;
          background: #3b82f6;
          color: #ffffff;
          padding: 1px 4px;
          border-radius: 2px;
        }

        .slack-message-box {
          border-left: 4px solid var(--primary-color);
          padding-left: 14px;
          margin-top: 10px;
        }

        .slack-msg-title {
          font-weight: 700;
          font-size: 14px;
          color: #ffffff;
          margin-bottom: 6px;
        }

        .slack-msg-body {
          font-size: 13px;
          line-height: 1.5;
          color: var(--text-secondary);
          margin-bottom: 8px;
        }

        .slack-msg-link {
          font-family: var(--font-mono);
          font-size: 13px;
          color: var(--primary-color);
          text-decoration: none;
          display: inline-block;
          background: rgba(192, 250, 30, 0.05);
          padding: 4px 8px;
          border-radius: 3px;
          border: 1px dashed rgba(192, 250, 30, 0.2);
          max-width: 100%;
          word-break: break-all;
          overflow-wrap: break-word;
          box-sizing: border-box;
        }

        /* Headings */
        .section-title {
          text-align: center;
          font-size: 20px;
          font-weight: 700;
          letter-spacing: 0.05em;
          margin-bottom: 40px;
          color: #ffffff;
          text-transform: uppercase;
          font-family: var(--font-mono);
        }

        /* How it works */
        .steps-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 24px;
          margin-bottom: 90px;
        }

        @media (min-width: 768px) {
          .steps-grid {
            grid-template-columns: repeat(3, 1fr);
          }
        }

        .step-card {
          background: var(--bg-card);
          border: 1px solid var(--border-color);
          border-radius: 4px;
          padding: 28px;
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          text-align: left;
        }

        .step-num {
          font-family: var(--font-mono);
          font-size: 11px;
          color: var(--primary-color);
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          margin-bottom: 16px;
          border: 1px solid rgba(192, 250, 30, 0.2);
          padding: 3px 8px;
          border-radius: 3px;
          background: rgba(192, 250, 30, 0.05);
        }

        .step-card h3 {
          font-size: 16px;
          font-weight: 700;
          color: #ffffff;
          margin-bottom: 12px;
        }

        .step-card p {
          font-size: 13.5px;
          line-height: 1.6;
          color: var(--text-secondary);
          margin: 0;
        }

        /* Value Matrix */
        .matrix-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 24px;
          margin-bottom: 90px;
        }

        @media (min-width: 600px) {
          .matrix-grid {
            grid-template-columns: repeat(2, 1fr);
          }
        }

        .matrix-card {
          border: 1px solid var(--border-color);
          background: rgba(255, 255, 255, 0.01);
          border-radius: 4px;
          padding: 28px;
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          text-align: left;
        }

        .matrix-icon {
          font-size: 18px;
          margin-bottom: 14px;
        }

        .matrix-card h3 {
          font-size: 15px;
          font-weight: 700;
          color: #ffffff;
          margin-bottom: 10px;
          font-family: var(--font-mono);
        }

        .matrix-card p {
          font-size: 13.5px;
          line-height: 1.55;
          color: var(--text-secondary);
          margin: 0;
        }

        /* Footer CTA */
        .footer-cta {
          text-align: center;
          border-top: 1px solid var(--border-color);
          padding-top: 80px;
          margin-top: 40px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 24px;
        }

        .footer-cta p {
          font-size: 15px;
          color: var(--text-primary);
          font-family: var(--font-mono);
          margin: 0;
        }

        .copyright {
          font-size: 12px;
          color: #4b5563;
          margin-top: 40px;
          text-align: center;
        }

        .copyright a {
          color: var(--text-secondary);
          text-decoration: none;
        }

        .copyright a:hover {
          text-decoration: underline;
        }
      </style>
    </head>
    <body>
      <div class="container">
        <!-- Header -->
        <header class="header">
          <div class="brand-title">
            <img src="/Safetyvue_Slack.png" class="brand-logo" alt="SafetyVue Logo" />
            SafetyVue <span class="accent-text">Vault</span>
          </div>
        </header>

        <!-- 1. Hero Section -->
        <section class="hero">
          <h2>Secure, Self-Destructing Data Sharing Built for Slack.</h2>
          <p>Stop leaving production passwords, API keys, and server credentials sitting permanently in your channel histories. Transmit temporary data safely with zero digital footprint.</p>
          
          <a href="/v1/slack/install" class="btn">
            <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path d="M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523 2.528 2.528 0 0 1-2.522-2.523 2.528 2.528 0 0 1 2.522-2.52h2.52v2.52zm1.261 0a2.528 2.528 0 0 1 2.52-2.52h5.043a2.528 2.528 0 0 1 2.522 2.52v5.042a2.528 2.528 0 0 1-2.522 2.52H8.823a2.528 2.528 0 0 1-2.52-2.52v-5.042zM8.823 5.043a2.528 2.528 0 0 1 2.52-2.522 2.528 2.528 0 0 1 2.522 2.522v2.52h-2.522a2.528 2.528 0 0 1-2.52-2.52zm0 1.261a2.528 2.528 0 0 1 2.52 2.52v5.043a2.528 2.528 0 0 1-2.522 2.522H3.78a2.528 2.528 0 0 1-2.52-2.522V8.824a2.528 2.528 0 0 1 2.52-2.52h5.043zm10.135 3.761a2.528 2.528 0 0 1 2.522-2.52 2.528 2.528 0 0 1 2.52 2.52v2.52h-2.52a2.528 2.528 0 0 1-2.522-2.52zm-1.262 0a2.528 2.528 0 0 1-2.52 2.52h-5.043a2.528 2.528 0 0 1-2.522-2.52V3.76a2.528 2.528 0 0 1 2.522-2.52h5.043a2.528 2.528 0 0 1 2.52 2.52v5.043zm-3.76 10.136a2.528 2.528 0 0 1-2.522 2.522 2.528 2.528 0 0 1-2.52-2.522v-2.52h2.52a2.528 2.528 0 0 1 2.522 2.52zm0-1.262a2.528 2.528 0 0 1-2.522-2.52v-5.043a2.528 2.528 0 0 1 2.52-2.522h5.043a2.528 2.528 0 0 1 2.52 2.522v5.043a2.528 2.528 0 0 1-2.52 2.52H15.19z"/>
            </svg>
            Add to Slack — It’s Free
          </a>

          <!-- 2. Interactive Visual (Slack Mockup) -->
          <div class="slack-mockup">
            <div class="slack-input">&gt; /safety DB_PASSWORD=production_db_secret_pass</div>
            <div class="slack-bot-header">
              <img src="/Safetyvue_Slack.png" class="slack-bot-avatar" alt="App Avatar" />
              <span class="slack-bot-name">SafetyVue Vault</span>
              <span class="slack-bot-badge">App</span>
            </div>
            <div class="slack-message-box">
              <div class="slack-msg-title">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="width:13px; height:13px; display:inline-block; vertical-align:middle; position:relative; top:-1px; margin-right:4px;">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                  <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                </svg>
                Secure Link Generated
              </div>
              <div class="slack-msg-body">This link will permanently self-destruct after <strong>one view</strong> or in <strong id="mock-timer" style="color: var(--primary-color); font-family: var(--font-mono);">7d 00h 00m 00s</strong>:</div>
              <a href="#" class="slack-msg-link" onclick="return false;">https://vault.safetyvue.net/secrets/3ac67f14...</a>
            </div>
          </div>
        </section>

        <!-- 3. How It Works -->
        <h2 class="section-title">How It Works</h2>
        <section class="steps-grid">
          <div class="step-card">
            <div class="step-num">Step 1</div>
            <h3>Enqueue Safely</h3>
            <p>Type the <code>/safety</code> command anywhere inside your workspace followed by your sensitive text payload.</p>
          </div>
          
          <div class="step-card">
            <div class="step-num">Step 2</div>
            <h3>Securely Route</h3>
            <p>Vault automatically scrubs your personal team identity markers and returns an encrypted, single-use tracking link.</p>
          </div>
          
          <div class="step-card">
            <div class="step-num">Step 3</div>
            <h3>Permanent Destruction</h3>
            <p>The exact millisecond the recipient opens the link, the backend database record is atomically shredded. It is gone forever.</p>
          </div>
        </section>

        <!-- 4. Value Matrix -->
        <h2 class="section-title">Why Corporate Teams Adopt It</h2>
        <section class="matrix-grid">
          <div class="matrix-card">
            <div class="matrix-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="var(--primary-color)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
              </svg>
            </div>
            <h3>Military-Grade Cryptography</h3>
            <p>Every secret payload is protected using robust symmetric AES-256-GCM encryption. Cleartext passwords never touch our physical hardware.</p>
          </div>

          <div class="matrix-card">
            <div class="matrix-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="var(--primary-color)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
              </svg>
            </div>
            <h3>Absolute Delete-on-Read</h3>
            <p>No caching, no soft-deletes, no secondary backups. Once retrieved, the data row is entirely wiped from existence before returning the plaintext to the user browser.</p>
          </div>

          <div class="matrix-card">
            <div class="matrix-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="var(--primary-color)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                <polyline points="7 10 12 15 17 10"/>
                <line x1="12" y1="15" x2="12" y2="3"/>
              </svg>
            </div>
            <h3>Smart Format Exporting</h3>
            <p>Recipients can seamlessly package and download revealed payloads directly into specialized .env, .md, or .docx formatting with a single click.</p>
          </div>

          <div class="matrix-card">
            <div class="matrix-icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="var(--primary-color)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                <path d="M12 2v2M5 21v-2M19 21v-2M7 11V7a5 5 0 0 1 10 0v4"/>
              </svg>
            </div>
            <h3>Crawler & Bot Protection</h3>
            <p>Native defense mechanisms block Slack preview engines and search crawlers from accidentally indexing or opening links early, guaranteeing it only destroys on a human click.</p>
          </div>
        </section>

        <!-- 5. Footer CTA -->
        <footer class="footer-cta">
          <p>Close your company's communication security loops today.</p>
          <a href="/v1/slack/install" class="btn">
            <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
              <path d="M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523 2.528 2.528 0 0 1-2.522-2.523 2.528 2.528 0 0 1 2.522-2.52h2.52v2.52zm1.261 0a2.528 2.528 0 0 1 2.52-2.52h5.043a2.528 2.528 0 0 1 2.522 2.52v5.042a2.528 2.528 0 0 1-2.522 2.52H8.823a2.528 2.528 0 0 1-2.52-2.52v-5.042zM8.823 5.043a2.528 2.528 0 0 1 2.52-2.522 2.528 2.528 0 0 1 2.522 2.522v2.52h-2.522a2.528 2.528 0 0 1-2.52-2.52zm0 1.261a2.528 2.528 0 0 1 2.52 2.52v5.043a2.528 2.528 0 0 1-2.522 2.522H3.78a2.528 2.528 0 0 1-2.52-2.522V8.824a2.528 2.528 0 0 1 2.52-2.52h5.043zm10.135 3.761a2.528 2.528 0 0 1 2.522-2.52 2.528 2.528 0 0 1 2.52 2.52v2.52h-2.52a2.528 2.528 0 0 1-2.522-2.52zm-1.262 0a2.528 2.528 0 0 1-2.52 2.52h-5.043a2.528 2.528 0 0 1-2.522-2.52V3.76a2.528 2.528 0 0 1 2.522-2.52h5.043a2.528 2.528 0 0 1 2.52 2.52v5.043zm-3.76 10.136a2.528 2.528 0 0 1-2.522 2.522 2.528 2.528 0 0 1-2.52-2.522v-2.52h2.52a2.528 2.528 0 0 1 2.522 2.52zm0-1.262a2.528 2.528 0 0 1-2.522-2.52v-5.043a2.528 2.528 0 0 1 2.52-2.522h5.043a2.528 2.528 0 0 1 2.52 2.522v5.043a2.528 2.528 0 0 1-2.52 2.52H15.19z"/>
            </svg>
            Install SafetyVue Vault
          </a>
          <div class="copyright">
            &copy; 2026 <a href="https://avantvue.net" target="_blank" rel="noopener">AvantVue LLC</a> &bull; <a href="/about">About</a> &bull; <a href="https://safetyvue.net" target="_blank" rel="noopener">Secured by SafetyVue</a> &bull; <a href="/legal">Terms & Privacy</a>
          </div>
        </footer>
      </div>

      <script>
        // Mock countdown timer for the landing page visual
        const timerEl = document.getElementById('mock-timer');
        let timeLeft = (7 * 24 * 60 * 60) + (3 * 3600) + (42 * 60) + 18; // Start at 7d 3h 42m 18s for visual interest

        function updateMockTimer() {
          const d = Math.floor(timeLeft / (24 * 3600));
          const h = Math.floor((timeLeft % (24 * 3600)) / 3600);
          const m = Math.floor((timeLeft % 3600) / 60);
          const s = timeLeft % 60;

          const pad = (n) => n.toString().padStart(2, '0');
          timerEl.textContent = d + 'd ' + pad(h) + 'h ' + pad(m) + 'm ' + pad(s) + 's';
          
          if (timeLeft > 0) timeLeft--;
        }

        setInterval(updateMockTimer, 1000);
        updateMockTimer();
      </script>
    </body>
    </html>
  `);
});

// About page route
app.get("/about", (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>SafetyVue Vault - About</title>
      <link rel="icon" type="image/x-icon" href="/favicon.ico">
      <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500;700&display=swap" rel="stylesheet">
      <link rel="stylesheet" href="/style.css">
      <style>
        .about-content h2 {
          font-size: 16px;
          font-weight: 700;
          color: var(--primary-color);
          margin-top: 32px;
          margin-bottom: 12px;
          font-family: var(--font-mono);
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }
        .about-content p {
          font-size: 14px;
          line-height: 1.6;
          color: var(--text-secondary);
          margin-bottom: 16px;
        }
        .about-content ul {
          margin-bottom: 24px;
          padding-left: 20px;
        }
        .about-content li {
          font-size: 14px;
          line-height: 1.6;
          color: var(--text-secondary);
          margin-bottom: 12px;
        }
        .back-btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          color: var(--primary-color);
          text-decoration: none;
          font-family: var(--font-mono);
          font-size: 12px;
          margin-bottom: 24px;
        }
      </style>
    </head>
    <body>
      <div class="glow-bg">
        <div class="glow-sphere sphere-1"></div>
        <div class="glow-sphere sphere-2"></div>
      </div>

      <main class="container">
        <header class="logo-container" style="margin-bottom: 30px;">
          <img src="/Safetyvue_Slack.png" class="logo-icon" alt="SafetyVue Logo" />
          <h1 class="brand-title">SafetyVue <span class="accent-text">Vault</span></h1>
        </header>

        <div class="card active" style="max-width: 700px; width: 100%; text-align: left; align-items: stretch; margin-bottom: 40px; padding: 40px;">
          <a href="/" class="back-btn">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="width: 14px; height: 14px;">
              <line x1="19" y1="12" x2="5" y2="12"></line>
              <polyline points="12 19 5 12 12 5"></polyline>
            </svg>
            Back to Home
          </a>
          
          <h2 style="font-size: 24px; font-weight: 700; color: #ffffff; margin-bottom: 16px;">About SafetyVue Vault</h2>
          
          <div class="about-content">
            <p>SafetyVue Vault is a lightweight, zero-knowledge utility that enables team members, clients, and developers to share sensitive credentials, API keys, and server passwords safely without leaving a permanent footprint in your communication histories.</p>

            <h2>Our Security Model</h2>
            <p>We prioritize a strict **Zero-Knowledge Architecture** built on top of robust cryptographic and ephemeral data design patterns:</p>
            <ul>
              <li><strong>Payload Encryption (AES-256-GCM):</strong> All sensitive data payloads sent via the <code>/safety</code> command are encrypted using industry-standard symmetric encryption prior to database commit.</li>
              <li><strong>Atomic Delete-on-Read:</strong> Wiping data from storage is executed inside a single atomic operation <em>before</em> the decrypted plaintext is returned to your browser. Once a link is clicked, the secret ceases to exist.</li>
              <li><strong>Enforced Ephemeral Retention:</strong> Active, unread secrets are automatically swept from our database after their expiration window (up to 7 days) to minimize exposure.</li>
            </ul>

            <h2>Core Features</h2>
            <ul>
              <li><strong>Slack Native:</strong> Generate secure links directly within Slack using the <code>/safety</code> command.</li>
              <li><strong>Anti-Crawler Defense:</strong> Native safeguards block link unfurlers and search bots from accidentally "reading" and destroying secrets early.</li>
              <li><strong>B2B Document Wrapper:</strong> Revealed secrets can be exported directly to <code>.env</code>, <code>.md</code>, or <code>.docx</code> formats via our client-side generator.</li>
            </ul>
            <h2>Operational Transparency</h2>
            <p>We believe that security tools should be simple, open, and honest about how they handle your data. This vault was built to solve the "password in chat" problem without creating a new data liability for your team.</p>
            
            <h2 style="margin-top: 32px;">The AvantVue Ecosystem</h2>
            <p>SafetyVue Vault is part of a suite of high-performance tools designed for safety consultants and contractors. Explore our other platforms:</p>
            <div style="display: flex; gap: 16px; margin-top: 16px;">
              <a href="https://safetyvue.net" class="btn" style="flex: 1; text-align: center; background: rgba(255,255,255,0.05); border: 1px solid var(--border-color); font-size: 14px; color: #ffffff;">SafetyVue.net</a>
              <a href="https://dealvue.com" class="btn" style="flex: 1; text-align: center; background: rgba(255,255,255,0.05); border: 1px solid var(--border-color); font-size: 14px; color: #ffffff;">DealVue.com</a>
            </div>
          </div>
        </div>

        <footer class="app-footer">
          &copy; 2026 <a href="https://avantvue.net" target="_blank" rel="noopener">AvantVue LLC</a> &bull; <a href="/about">About</a> &bull; <a href="https://safetyvue.net" target="_blank" rel="noopener">Secured by SafetyVue</a> &bull; <a href="/legal">Terms & Privacy</a>
        </footer>
      </main>
    </body>
    </html>
  `);
});

// Legal terms & privacy route
app.get("/legal", (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>SafetyVue Vault - Terms & Privacy</title>
      <link rel="icon" type="image/x-icon" href="/favicon.ico">
      <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500;700&display=swap" rel="stylesheet">
      <link rel="stylesheet" href="/style.css">
      <style>
        .legal-content h2 {
          font-size: 16px;
          font-weight: 700;
          color: var(--primary-color);
          margin-top: 32px;
          margin-bottom: 12px;
          font-family: var(--font-mono);
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }
        .legal-content h3 {
          font-size: 14px;
          font-weight: 700;
          color: #ffffff;
          margin-top: 20px;
          margin-bottom: 8px;
        }
        .legal-content p {
          font-size: 13.5px;
          line-height: 1.6;
          color: var(--text-secondary);
          margin-bottom: 16px;
        }
        .legal-content ul {
          margin-bottom: 16px;
          padding-left: 20px;
        }
        .legal-content li {
          font-size: 13.5px;
          line-height: 1.6;
          color: var(--text-secondary);
          margin-bottom: 8px;
        }
        .legal-meta {
          font-size: 12.5px;
          font-family: var(--font-mono);
          color: var(--text-secondary);
          margin-bottom: 24px;
          border-bottom: 1px solid var(--border-color);
          padding-bottom: 16px;
        }
        .legal-meta div {
          margin-bottom: 4px;
        }
        .back-btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          color: var(--primary-color);
          text-decoration: none;
          font-family: var(--font-mono);
          font-size: 12px;
          margin-bottom: 24px;
          transition: opacity 0.2s;
        }
        .back-btn:hover {
          opacity: 0.8;
          text-decoration: underline;
        }
      </style>
    </head>
    <body>
      <div class="glow-bg">
        <div class="glow-sphere sphere-1"></div>
        <div class="glow-sphere sphere-2"></div>
      </div>

      <main class="container">
        <header class="logo-container" style="margin-bottom: 30px;">
          <img src="/Safetyvue_Slack.png" class="logo-icon" alt="SafetyVue Logo" />
          <h1 class="brand-title">SafetyVue <span class="accent-text">Vault</span></h1>
        </header>

        <div class="card active" style="max-width: 700px; width: 100%; text-align: left; align-items: stretch; margin-bottom: 40px; padding: 40px;">
          <a href="/" class="back-btn">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="width: 14px; height: 14px;">
              <line x1="19" y1="12" x2="5" y2="12"></line>
              <polyline points="12 19 5 12 12 5"></polyline>
            </svg>
            Back to Home
          </a>
          
          <h2 style="font-size: 24px; font-weight: 700; color: #ffffff; margin-bottom: 8px;">Legal Documentation</h2>
          
          <div class="legal-meta">
            <div>Effective Date: June 23, 2026</div>
            <div>Operated by: <strong>SafetyVue Vault</strong>, a product of <strong>AvantVue LLC</strong></div>
            <div>Product Link: <a href="https://vault.safetyvue.net" style="color: var(--primary-color); text-decoration: none;">SafetyVue Vault</a></div>
          </div>

          <div class="legal-content">
            <p>This document contains both our <strong>Privacy Policy</strong> and <strong>Terms of Service</strong>. By using SafetyVue Vault, you agree to these practices.</p>

            <h2 style="color: #ffffff; border-bottom: 1px solid var(--border-color); padding-bottom: 8px; margin-top: 40px;">Part 1: Privacy Policy</h2>
            <p>We are committed to a "Privacy-First" architecture. Here is how we handle your data:</p>

            <h3>1.1 Zero-Knowledge Encryption</h3>
            <p>All sensitive payloads sent via the <code>/safety</code> command are encrypted using AES-256-GCM. We never store or transmit cleartext passwords. We cannot read your secrets.</p>

            <h3>1.2 Atomic Destruction</h3>
            <p>Secrets are subject to "Delete-on-Read" enforcement. Data is atomically purged from our database immediately upon retrieval or after 7 days, whichever comes first. Once deleted, data is unrecoverable.</p>

            <h3>1.3 Data Collection (Leads)</h3>
            <p>During the Slack installation process, we collect the <strong>installer's email address</strong> and workspace identifiers (Team ID). This information is used solely for administrative purposes and internal lead generation. We do not sell this data to third parties.</p>

            <h3>1.4 Consent to Contact</h3>
            <p>By installing the application, you consent to receive occasional administrative and product-related updates from AvantVue LLC. You may opt-out of these communications at any time.</p>

            <h2 style="color: #ffffff; border-bottom: 1px solid var(--border-color); padding-bottom: 8px; margin-top: 40px;">Part 2: Terms of Service</h2>
            
            <h3>2.1 "As-Is" Service (Free Usage)</h3>
            <p>SafetyVue Vault is provided as a <strong>free utility</strong> on an "as-is" and "as-available" basis. While we strive for 99.9% uptime, we make no warranties regarding service availability or the absolute security of data transmission over the internet.</p>

            <h3>2.2 Governing Law</h3>
            <p>These terms are governed by the laws of the <strong>State of Delaware</strong>. Any disputes shall be resolved via binding arbitration in Wilmington, Delaware, under the rules of the American Arbitration Association.</p>

            <h3>2.3 Limitation of Liability</h3>
            <p>In no event shall AvantVue LLC be liable for any loss of data, profit, or business interruption arising from the use or inability to use this service, even if we have been notified of the possibility of such damage.</p>

            <h3>2.4 Acceptable Use</h3>
            <p>You agree not to use SafetyVue Vault for any illegal purposes, to transmit malicious code, or to engage in any activity that disrupts the integrity of the service.</p>

            <h3>2.5 Right to Modify</h3>
            <p>We reserve the right to modify these terms or the service itself at any time. Continued use of the service after such changes constitutes acceptance of the new terms.</p>

            <h3>Contact</h3>
            <p>Legal inquiries: <strong>legal@avantvue.net</strong></p>
          </div>
        </div>

        <footer class="app-footer">
          &copy; 2026 <a href="https://avantvue.net" target="_blank" rel="noopener">AvantVue LLC</a> &bull; <a href="/about">About</a> &bull; <a href="https://safetyvue.net" target="_blank" rel="noopener">Secured by SafetyVue</a> &bull; <a href="/legal">Terms & Privacy</a>
        </footer>
      </main>
    </body>
    </html>
  `);
});

// 404 Handler
app.use((req, res) => {
  res.status(404).json({ error: "Endpoint not found." });
});

export default app;
