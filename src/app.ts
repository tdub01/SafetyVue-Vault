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
      <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;600;700&display=swap" rel="stylesheet">
      <style>
        body {
          font-family: 'Outfit', sans-serif;
          background-color: #0b0f19;
          color: #f3f4f6;
          margin: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: 100vh;
          text-align: center;
        }
        .card {
          background: rgba(255, 255, 255, 0.03);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 24px;
          padding: 48px;
          max-width: 500px;
          width: 90%;
          backdrop-filter: blur(20px);
          box-shadow: 0 20px 50px rgba(0, 0, 0, 0.3);
        }
        h1 {
          font-size: 36px;
          margin: 0 0 16px 0;
          background: linear-gradient(135deg, #60a5fa, #2563eb);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }
        p {
          font-size: 16px;
          line-height: 1.6;
          color: #9ca3af;
          margin: 0 0 32px 0;
        }
        .btn {
          display: inline-block;
          background: linear-gradient(135deg, #10b981, #059669);
          color: #ffffff;
          text-decoration: none;
          padding: 14px 28px;
          border-radius: 12px;
          font-weight: 600;
          transition: transform 0.2s, box-shadow 0.2s;
          box-shadow: 0 4px 20px rgba(16, 185, 129, 0.3);
        }
        .btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 6px 24px rgba(16, 185, 129, 0.4);
        }
      </style>
    </head>
    <body>
      <div class="card">
        <h1>SafetyVue Vault</h1>
        <p>A secure, zero-knowledge ephemeral password and secret sharing tool integrated with Slack.</p>
        <a href="/v1/slack/install" class="btn">Add to Slack</a>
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
