# PortfolioIntell — Frontend

> ⚠️ **Note:** This frontend was fully AI-generated (Claude) to serve as a visual interface for the [PortfolioIntell API](https://github.com/CampsPA/portfolio-api). It is not intended to demonstrate frontend engineering skills. The focus of this project is the backend architecture, financial algorithms, and production deployment.

---

## Purpose

This React client exists to make the PortfolioIntell API accessible without reading raw JSON. It demonstrates the full capabilities of the backend in a visual, interactive way — including portfolio management, quantitative analysis, and performance history tracking.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | React 18 |
| Language | TypeScript |
| Build Tool | Vite |
| Charts | Recharts |
| Styling | CSS-in-JS (inline styles + CSS variables) |
| Routing | Custom hash-based router (no library) |

---

## Features

- JWT authentication (login + register)
- Portfolio creation and management
- Holdings tracking with live price fetching
- Quantitative analysis dashboard:
  - Portfolio value, P&L, Sharpe ratio, volatility, max drawdown
  - Pie charts — current vs max-Sharpe allocation
  - Bar charts — current vs optimized vs min-volatility weights
  - Per-ticker annualized return and volatility charts
- Analysis history with performance over time line charts

---

## Backend

This frontend connects to the PortfolioIntell FastAPI backend:

- **Repo:** [github.com/CampsPA/portfolio-api](https://github.com/CampsPA/portfolio-api)
- **Live API:** `http://52.3.232.204:8000`
- **Live Demo:** `http://52.3.232.204:3000`

---

## Running Locally

```bash
git clone https://github.com/CampsPA/portfoliointell-frontend
cd portfoliointell-frontend
npm install
```

Create a `.env` file:
```
VITE_API_URL=http://52.3.232.204:8000
```

Then run:
```bash
npm run dev
```

App will be available at `http://localhost:5173`

---

## Deployment

Built with Vite and served as static files via Nginx on AWS EC2.

```bash
# Build
npm run build

# Copy to EC2 (run from local Git Bash)
scp -i "your-key.pem" -r dist/ ubuntu@<ec2-ip>:~/frontend

# On EC2
sudo cp -r ~/frontend/dist/* /var/www/html/
sudo systemctl restart nginx
```
