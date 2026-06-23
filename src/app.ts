import express, { Express } from 'express';
import path from 'node:path';
import slackRouter from './routes/slack.js';
import secretsRouter from './routes/secrets.js';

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
const publicPath = path.join(process.cwd(), 'src', 'public');
app.use(express.static(publicPath));

// API Routes
app.use('/v1/slack', slackRouter);
app.use('/v1/secrets', secretsRouter);

// Secret reveal web UI route
app.get('/secrets/:id', (req, res) => {
  res.sendFile(path.join(publicPath, 'index.html'));
});

// Root route
app.get('/', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>SafetyVue Vault</title>
      <meta name="slack-app-id" content="A0BCNQRFQ1G">
      <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><path d=%22M50 15 L80 30 L80 60 C80 75 50 85 50 85 C50 85 20 75 20 60 L20 30 Z%22 fill=%22%23c0fa1e%22/></svg>">
      <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;600;700&family=JetBrains+Mono:wght@400;500;700&display=swap" rel="stylesheet">
      <style>
        body {
          font-family: 'Outfit', sans-serif;
          background-color: #0e1118;
          color: #f4f4f5;
          margin: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: 100vh;
          text-align: center;
        }
        .card {
          background: #121520;
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 4px;
          padding: 48px;
          max-width: 500px;
          width: 90%;
          box-shadow: 0 20px 50px rgba(0, 0, 0, 0.5);
        }
        .logo-container {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          margin-bottom: 24px;
        }
        .logo-icon {
          width: 48px;
          height: 48px;
          filter: drop-shadow(0 2px 8px rgba(192, 250, 30, 0.15));
        }
        h1 {
          font-size: 28px;
          margin: 0;
          font-weight: 700;
          letter-spacing: -0.02em;
          color: #ffffff;
        }
        h1 .accent-text {
          font-weight: 400;
          color: #a1a1aa;
        }
        p {
          font-size: 15px;
          line-height: 1.6;
          color: #a1a1aa;
          margin: 24px 0 32px 0;
        }
        .btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          background: #c0fa1e;
          color: #0e1118;
          text-decoration: none;
          padding: 14px 28px;
          border-radius: 4px;
          font-weight: 600;
          font-size: 15px;
          border: 1px solid #c0fa1e;
          transition: background-color 0.15s ease, border-color 0.15s ease;
        }
        .btn:hover {
          background: #a8e010;
          border-color: #a8e010;
        }
        .btn svg {
          fill: currentColor;
          width: 18px;
          height: 18px;
        }
      </style>
    </head>
    <body>
      <div class="card">
        <div class="logo-container">
          <img src="/Safetyvue_Slack.png" class="logo-icon" alt="SafetyVue Logo" />
          <h1>SafetyVue <span class="accent-text">Vault</span></h1>
        </div>
        <p>A secure, zero-knowledge ephemeral password and secret sharing tool integrated with Slack.</p>
        <a href="/v1/slack/install" class="btn">
          <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path d="M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523 2.528 2.528 0 0 1-2.522-2.523 2.528 2.528 0 0 1 2.522-2.52h2.52v2.52zm1.261 0a2.528 2.528 0 0 1 2.52-2.52h5.043a2.528 2.528 0 0 1 2.522 2.52v5.042a2.528 2.528 0 0 1-2.522 2.52H8.823a2.528 2.528 0 0 1-2.52-2.52v-5.042zM8.823 5.043a2.528 2.528 0 0 1 2.52-2.522 2.528 2.528 0 0 1 2.522 2.522v2.52h-2.522a2.528 2.528 0 0 1-2.52-2.52zm0 1.261a2.528 2.528 0 0 1 2.52 2.52v5.043a2.528 2.528 0 0 1-2.522 2.522H3.78a2.528 2.528 0 0 1-2.52-2.522V8.824a2.528 2.528 0 0 1 2.52-2.52h5.043zm10.135 3.761a2.528 2.528 0 0 1 2.522-2.52 2.528 2.528 0 0 1 2.52 2.52v2.52h-2.52a2.528 2.528 0 0 1-2.522-2.52zm-1.262 0a2.528 2.528 0 0 1-2.52 2.52h-5.043a2.528 2.528 0 0 1-2.522-2.52V3.76a2.528 2.528 0 0 1 2.522-2.52h5.043a2.528 2.528 0 0 1 2.52 2.52v5.043zm-3.76 10.136a2.528 2.528 0 0 1-2.522 2.522 2.528 2.528 0 0 1-2.52-2.522v-2.52h2.52a2.528 2.528 0 0 1 2.522 2.52zm0-1.262a2.528 2.528 0 0 1-2.522-2.52v-5.043a2.528 2.528 0 0 1 2.52-2.522h5.043a2.528 2.528 0 0 1 2.52 2.522v5.043a2.528 2.528 0 0 1-2.52 2.52H15.19z"/>
          </svg>
          Add to Slack
        </a>
      </div>
    </body>
    </html>
  `);
});

// 404 Handler
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found.' });
});

export default app;
