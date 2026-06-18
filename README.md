# AgentFlow 🚀

![Banner](https://raw.githubusercontent.com/zakis/agentflow/main/.github/banner.png)

**AgentFlow** – a sleek, AI‑driven multi‑agent playground built with **Next.js 14** and **React**. It lets you type a task, spin up a team of specialized agents (Planner, Developer, Reviewer), and watch the whole pipeline in realtime with gorgeous glass‑morphism UI and subtle micro‑animations.

---

## ✨ Features

- **Dynamic multi‑agent workflow** – planner breaks down tasks, developer writes code, reviewer refines it.
- **Live collaborative chat** – see thoughts, events and messages as they happen.
- **Beautiful UI** – glass panels, gradient accents, animated icons, and a glowing empty‑state.
- **Responsive design** – works on desktop and mobile.
- **Instant deploy** – one‑click Vercel deployment.
- **Extensible** – add new agents or replace existing ones with just a few lines.

---

## 🛠️ Tech Stack

- **Next.js 14** (app router, turbopack)
- **TypeScript**
- **React 18** with hooks
- **Tailwind‑free CSS** – handcrafted stylesheet with custom animations (`animate-float`, `animate-spin-slow`, `animate-pulse-dot`).
- **Supabase** for optional persistence (demo only).

---

## 🚀 Getting Started

```bash
# Clone the repo
git clone https://github.com/zakis/agentflow.git
cd agentflow

# Install dependencies
npm install   # or yarn, pnpm, bun

# Run the dev server
npm run dev   # http://localhost:3000
```

The app will automatically reload when you edit `src/app/page.tsx` or any component.

---

## 📦 Build & Deploy

```bash
# Create an optimized production build
npm run build

# Preview the production build locally
npm start
```

Deploy to **Vercel** with a single click:

[![Deploy to Vercel](https://vercel.com/button)](https://vercel.com/new?utm_source=github&utm_medium=readme&utm_campaign=deploy-button)

---

## 📂 Project Structure

```
├─ src/                # React components & pages
│   ├─ app/            # Next.js app router (page.tsx, layout.tsx)
│   └─ lib/            # Helper utilities (supabase, band, etc.)
├─ agents/             # Agent implementations (planner, developer, reviewer)
├─ public/             # Static assets (icons, favicon)
├─ next.config.ts      # Custom turbopack root config
├─ globals.css         # Global CSS with animations
└─ README.md           # You are reading it!
```

---

## 🤝 Contributing

1. Fork the repository.
2. Create a new branch (`git checkout -b feature/awesome-feature`).
3. Make your changes and ensure the UI still looks premium.
4. Submit a Pull Request – we love clean code and gorgeous designs!

---

## 📄 License

MIT © 2026 **Zakis** – feel free to use, remix, and ship your own AI‑agent UI.

---

## 🙋‍♀️ Need Help?

Open an issue or ping me on **GitHub Discussions**. Happy hacking!
