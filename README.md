# Print Shop Admin

A Node.js + Express + MongoDB admin dashboard for managing print-shop service categories, services, gallery projects, enquiries, pricing, and reports.

## Requirements

- Node.js 20.19+ (Node 22 LTS is recommended)
- A MongoDB database. MongoDB Atlas is the easiest option if MongoDB Server is not installed on your PC.

## 1. Configure MongoDB Atlas (no local MongoDB installation required)

1. Create a free cluster at https://www.mongodb.com/cloud/atlas.
2. In **Database Access**, create a database user and password.
3. In **Network Access**, add your current IP address. For local development only, you can temporarily use `0.0.0.0/0`; restrict this before production.
4. Select **Connect → Drivers → Node.js** and copy the connection string.
5. Replace the username/password placeholders in the connection string. URL-encode special characters in the username or password.
6. Use a database name such as `printshop` in the URI path.

You do not need MongoDB Compass or a local MongoDB Server when using Atlas.

## 2. Configure environment variables

Open a terminal in the folder containing this `package.json` and run:

```powershell
Copy-Item .env.example .env
```

Open `.env` and set:

- `MONGO_URI`: your MongoDB Atlas connection string.
- `JWT_SECRET`: a private random secret. Generate one with:
  ```powershell
  node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
  ```
- `ADMIN_EMAIL`: the email you will use to sign in.
- `ADMIN_PASSWORD`: a strong password of at least 10 characters.

Never share `.env`, commit it to Git, or put database credentials in frontend JavaScript.

## 3. Install and run

```powershell
npm install
npm run check
npm run dev
```

Open http://localhost:5000. Sign in with the `ADMIN_EMAIL` and `ADMIN_PASSWORD` values from `.env`.

The first successful startup creates the initial admin account and seeds the 10 standard service categories. If the admin already exists, its password is not overwritten on restart.

## 4. Verify the backend

Open http://localhost:5000/api/health. A successful database connection returns JSON with `ok: true` and `database: "connected"`.

## 5. Features and API

- Admin login with signed, expiring JWT tokens.
- Dashboard totals and recent enquiries.
- Category create, edit, delete, activate/deactivate, and reorder.
- Service and gallery CRUD with image uploads.
- Enquiry management and private document downloads.
- Pricing records with bulk slabs and extra charges.
- JSON, CSV, Excel, and PDF reports.
- Public catalogue: `GET /api/public/services`.
- Public enquiry submission: `POST /api/enquiries` (multipart form fields: `customerName`, `phone`, optional `email`, `service`, `document`, `pages`, `language`, `requirements`).

Images are stored under `server/uploads`. Enquiry documents are stored under `server/private` and are only downloadable by an authenticated admin.

## Notes

- This ZIP contains the admin dashboard frontend and backend API. It does not contain a separate customer-facing storefront/website.
- The `.env` file is intentionally not included. Use `.env.example` to create your own local credentials.
- If you previously shared a ZIP containing real database credentials, rotate the MongoDB database user's password and update your local `.env`.
