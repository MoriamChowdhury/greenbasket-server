import nodemailer from "nodemailer";

const transport = nodemailer.createTransport({
  service: "gmail",
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});

export const sendResetMail = (to: string, url: string) =>
  transport.sendMail({
    from: `GreenBasket <${process.env.SMTP_USER}>`,
    to,
    subject: "Reset your GreenBasket password",
    text: `Open this link to set a new password:\n${url}`,
  });