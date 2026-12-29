import "dotenv/config";
import dns from "node:dns";
import mongoose from "mongoose";

 dns.setServers(["8.8.8.8", "1.1.1.1"]); // Google ar Cloudflare DNS

await mongoose.connect(process.env.MONGODB_URI!);
export const client = mongoose.connection.getClient();
export const db = client.db();