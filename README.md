# SafetyVue Vault

> **Secure, Self-Destructing Data Sharing Built for Slack.**

SafetyVue Vault is a lightweight, zero-knowledge utility that enables team members, clients, and developers to share sensitive credentials, API keys, and server passwords safely without leaving a permanent footprint in your communication histories.

---

## 🔒 Security & Privacy Model

We prioritize a strict **Zero-Knowledge Architecture** built on top of robust cryptographic and ephemeral data design patterns:

- **Payload Encryption (AES-256-GCM):** All sensitive data payloads sent via the `/safety` command are encrypted using industry-standard symmetric encryption prior to database commit.
- **Atomic Delete-on-Read:** Wiping data from persistent storage is executed inside a single atomic operation _before_ the decrypted plaintext is returned to the browser. Once a link is clicked, the secret ceases to exist.
- **Default 7-Day Retention:** Active, unread secrets are automatically swept from the database after a maximum duration of 7 days to minimize exposure.
- **No Metadata Mapping:** The database record stores only the cipher content, IV, auth tag, and expiration timestamp. It contains zero references to workspaces, channels, senders, or recipients.

---

## 🚀 Key Features

- **Slack Native Integration:** Type `/safety [secret]` inside your workspace to receive an ephemeral, secure single-use link.
- **Pro-Tip (Duration Flags):** Control how long a secret lasts by adding flags: `/safety [secret] --1h` (Supports: `--10m`, `--1h`, `--24h`, `--7d`).
- **Atomic Self-Destruction:** Link expires instantly upon click or at the end of its TTL.
- **B2B Web Exporter:** Decrypt and download secrets directly into `.env`, `.md`, `.docx`, or `.txt` formats from a premium, high-contrast UI.
- **Anti-Crawler Protection:** Integrated safeguards block Slack crawler engines from opening link previews and accidentally self-destructing your secrets early.

---

## 🛠️ Quick Start & Local Setup

### Prerequisites

- **Node.js** (LTS version)
- **pnpm** (Recommended package manager)

### Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/tdub01/SafetyVue-Vault.git
   cd SafetyVue-Vault
   ```

2. Install dependencies:

   ```bash
   pnpm install
   ```

3. Configure your environment variables:

   ```bash
   cp .env.example .env
   ```

   Open `.env` and configure your credentials. Specifically, generate a 64-character hexadecimal key (256-bit) for your `MASTER_SECRET`. You can generate one via:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

4. Build and start the development server:
   ```bash
   pnpm run build
   pnpm start
   ```

---

## 🧪 Testing & Quality

We use **Vitest** for unit and integration tests and **TypeScript** for static analysis:

```bash
# Run automated tests
pnpm test

# Run type check
pnpm run typecheck
```

---

## ⚖️ License & Branding

SafetyVue Vault is a product of **AvantVue LLC**.

Distributed under the MIT License. See [LICENSE](LICENSE) for more information.

Copyright &copy; 2026 [AvantVue LLC](https://avantvue.net) • [SafetyVue](https://safetyvue.net) • [DealVue](https://dealvue.com)
