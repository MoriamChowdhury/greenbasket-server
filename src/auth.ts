import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { client, db } from "./db.js";
import { sendResetMail } from "./mail.js";

const strong = (p: string = "") => p.length >= 6 && /[A-Z]/.test(p) && /[a-z]/.test(p);

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins: [process.env.CLIENT_URL!],
  database: mongodbAdapter(db, { client }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 6,
    autoSignIn: false,
    sendResetPassword: async ({ user, url }) => { await sendResetMail(user.email, url); },
  },
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    },
  },
  user: {
    additionalFields: {
      role: { type: "string", defaultValue: "customer", input: true },
      isActive: { type: "boolean", defaultValue: true, input: false },
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      const paths = ["/sign-up/email", "/change-password", "/reset-password"];
      if (!paths.includes(ctx.path)) return;
      if (!strong(ctx.body?.password ?? ctx.body?.newPassword)) {
        throw new APIError("BAD_REQUEST", {
          message: "Password needs 6+ characters, one uppercase and one lowercase letter",
        });
      }
    }),
  },
  databaseHooks: {
    user: {
      create: {
        // nobody can register as admin
        before: async (user) => ({
          data: { ...user, role: user.role === "manager" ? "manager" : "customer" },
        }),
      },
      update: {
        // users cannot change their own role
        before: async (data) => (data.role !== undefined ? false : { data }),
      },
    },
  },
});