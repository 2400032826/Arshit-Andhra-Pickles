# Arshit Andhra Pickles — E-Commerce Platform

**Tagline:** *Traditional Taste... Forever*  
**Store WhatsApp:** `+91 8884479045`

A production-ready full-stack e-commerce platform for **Arshit Andhra Pickles** split cleanly into three apps:
- `/backend` (`http://localhost:5000`) — Node.js + Express + TypeScript + MongoDB Atlas + Nodemailer OTP + Cloudinary signed uploads
- `/frontend` (`http://localhost:5173`) — Customer Storefront (React + Vite + TypeScript + Tailwind CSS, zero admin code)
- `/admin` (`http://localhost:5174`) — Standalone Admin Portal (React + Vite + TypeScript + Tailwind CSS + Recharts)

---

## 1. Prerequisites

- **Node.js** v20+ and **npm**
- **MongoDB Atlas** cluster (or local MongoDB instance)
- **Gmail account** with **2-Step Verification** enabled + a **Gmail App Password** (for customer Email OTP)
- **Cloudinary** account (for admin product image uploads)

---

## 2. Gmail App Password Setup (Required for Email OTP)

Customer checkout and **My Orders** use passwordless **6-digit Email OTP** sent from `"Arshit Andhra Pickles" <chundurilaxminarayana0@gmail.com>`.

1. Sign in to the Google Account (`chundurilaxminarayana0@gmail.com`).
2. Visit **Google Account → Security** and turn on **2-Step Verification**.
3. Open **App passwords** (search "App passwords" in Google Account settings).
4. Create an App Password (e.g., named `Arshit Pickles Backend`).
5. Copy the 16-character App Password (without spaces) into `SMTP_PASS` in `/backend/.env`.
6. Never commit `.env` or expose `SMTP_PASS` to the frontend or admin apps.

---

## 3. Environment Configuration

Copy the `.env.example` file in each folder:

- **Backend (`/backend/.env`):**
  - `MONGODB_URI`: MongoDB Atlas connection string
  - `JWT_SECRET`: Random secret (32+ chars)
  - `OTP_HMAC_SECRET`: Separate random secret (32+ chars) for HMAC-SHA256 OTP hashing
  - `CLIENT_URL=http://localhost:5173`
  - `ADMIN_URL=http://localhost:5174`
  - `CORS_ORIGINS=http://localhost:5173,http://localhost:5174`
  - `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_SECURE=true`, `SMTP_USER=chundurilaxminarayana0@gmail.com`, `SMTP_PASS=<app-password>`, `MAIL_FROM_NAME=Arshit Andhra Pickles`
  - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
  - `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_ADMIN_NAME`

### Contact, Map Coordinates & Notification Email (Admin Store Settings)
From the standalone Admin Panel (`/settings`), the store owner can edit:
- **Public Contact Details:** `contactPhone`, `email`, `address`, `whatsappNumber` (`8884479045` default). Blank fields are automatically hidden on the storefront.
- **Notification Email:** `notificationEmail` receives email alerts whenever a customer submits the Contact Us enquiry form (falls back to `email` or `SMTP_USER` if blank). All enquiries are also saved in MongoDB (`ContactMessage`) and manageable under **Enquiries** (`/messages`) in the Admin Panel.
- **Map Coordinates & Business Hours:** `latitude` (`16.398106` default), `longitude` (`77.362017` default), `businessHours` (`openTime`, `closeTime`, `daysLabel`, `enabled` driving the live `"Open now / Closed"` IST badge), and optional `socialLinks` (`instagram`, `facebook`, `youtube`).

- **Storefront (`/frontend/.env`):**
  - `VITE_API_BASE_URL=/api` (in dev, or `https://api.yourdomain.com/api` in production)

- **Admin (`/admin/.env`):**
  - `VITE_API_BASE_URL=/api` (in dev, or `https://api.yourdomain.com/api` in production)
  - `VITE_STOREFRONT_URL=http://localhost:5173` (or `https://yourdomain.com` in production)

---

## 4. Install, Seed & CLI Commands

```bash
# 1. Install dependencies
cd backend && npm install
cd ../frontend && npm install
cd ../admin && npm install
```

### Seed Initial Database (No Demo Products)
Creates ONLY: the first admin (from `SEED_ADMIN_*`), the 9 default pickle categories, default store settings (`whatsappNumber: 8884479045`, blank/safe defaults), and default customization definitions (`Spice Level`, `Oil Preference`, `Extra Add-ons`, `Special Instructions`):

```bash
cd backend
npm run seed
```

### Create Additional Admin Accounts
There is no public admin registration. Create admins from the CLI:

```bash
cd backend
npm run create-admin -- --email newadmin@yourdomain.com --name "Manager" --password "StrongPassword@123"
```

### Clean Previously Seeded Demo Data
If you previously seeded demo/sample products or placeholder data into MongoDB, run:

```bash
cd backend
npm run clean:demo
```

---

## 5. Running Locally

Start all three processes in separate terminals:

```bash
# Terminal 1 — Backend API (http://localhost:5000)
cd backend && npm run dev

# Terminal 2 — Customer Storefront (http://localhost:5173)
cd frontend && npm run dev

# Terminal 3 — Standalone Admin Portal (http://localhost:5174)
cd admin && npm run dev
```

---

## 6. Testing & Verification

```bash
# Backend integration tests (OTP flow, order validation, idempotency, pricing, admin lockout, customers)
cd backend && npm test && npm run build

# Storefront TypeScript & Vite build
cd frontend && npm run build

# Admin TypeScript & Vite build
cd admin && npm run build
```

---

## 7. Deployment

- **Backend (Render / Railway):** Deploy `/backend` (`npm install && npm run build`, start `npm start`). Set `NODE_ENV=production`, `CLIENT_URL=https://yourdomain.com`, `ADMIN_URL=https://admin.yourdomain.com`, `MONGODB_URI`, `JWT_SECRET`, `OTP_HMAC_SECRET`, `SMTP_*`, and `CLOUDINARY_*`.
- **Storefront (Vercel / Netlify):** Deploy `/frontend` (`npm run build`, output `dist`, `VITE_API_BASE_URL=https://api.yourdomain.com/api`). Includes `vercel.json` and `_redirects`.
- **Admin Portal (Vercel / Netlify):** Deploy `/admin` as a **separate** project/subdomain (`admin.yourdomain.com`, `npm run build`, output `dist`, `VITE_API_BASE_URL=https://api.yourdomain.com/api`, `VITE_STOREFRONT_URL=https://yourdomain.com`). Includes `vercel.json` and `_redirects`.
