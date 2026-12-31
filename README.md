# GreenBasket Server

**Live API:**https://greenbasket-server-lilac.vercel.app/
**Live Site[CLIENT_URL]:**  https://greenbasket-client-sand.vercel.app/

## Purpose
REST API for the GreenBasket grocery marketplace and delivery system.

## Key Features
- BetterAuth authentication with role-based authorization
- Product, category, store, cart, order, wishlist and review APIs
- MongoDB aggregation for dashboard analytics
- SSLCommerz payment callbacks
- Gemini AI assistant, image upload and password reset email

## NPM Packages
express, mongoose, better-auth, dotenv, nodemailer, typescript, tsx, @types/express, @types/node, @types/nodemailer

## Run Locally
1. `npm install`
2. Create `.env` with: PORT, MONGODB_URI, CLIENT_URL, SERVER_URL, BETTER_AUTH_URL, BETTER_AUTH_SECRET, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD, IMGBB_API_KEY, SSL_STORE_ID, SSL_STORE_PASSWORD, GEMINI_API_KEY, GEMINI_MODEL, SMTP_USER, SMTP_PASS
3. `npm run seed`
4. `npm run dev`