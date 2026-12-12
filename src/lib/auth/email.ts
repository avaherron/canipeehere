import "server-only";
import { CODE_MINUTES } from "./config";

/** Who sign-in emails come from. The domain must be verified in Resend. */
const FROM = process.env.EMAIL_FROM ?? "Can I Pee Here? <sign-in@canipeehere.com>";

/**
 * Sends the sign-in code (and a link that fills it in) through Resend's email API.
 * Without RESEND_API_KEY in local development, the code is printed to the
 * terminal instead (never the email address).
 */
export async function sendSignInEmail(to: string, code: string, link: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    if (process.env.NODE_ENV === "production") throw new Error("RESEND_API_KEY is not set.");
    console.log(`[sign-in] Local development: code ${code}, link ${link}`);
    return;
  }

  const text = [
    `Your sign-in code for Can I Pee Here? is ${code}`,
    "",
    `Or open this link to finish signing in: ${link}`,
    "",
    `The code and link work once, for ${CODE_MINUTES} minutes.`,
    "If you didn't ask to sign in, you can ignore this email. No account is made until the code is used.",
  ].join("\n");

  const html = `<div style="font-family:Inter,Arial,sans-serif;color:#14212b;max-width:480px">
  <p>Your sign-in code for Can I Pee Here? is</p>
  <p style="font-size:32px;font-weight:700;letter-spacing:6px;margin:8px 0 16px">${code}</p>
  <p><a href="${link}" style="color:#0b6463;font-weight:600">Or tap here to finish signing in</a></p>
  <p style="color:#4a555e;font-size:14px">The code and link work once, for ${CODE_MINUTES} minutes. If you didn't ask to sign in, you can ignore this email. No account is made until the code is used.</p>
</div>`;

  // RESEND_API_URL lets tests point at a stand-in server.
  const response = await fetch(process.env.RESEND_API_URL ?? "https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM, to: [to], subject: `${code} is your Can I Pee Here? code`, text, html }),
  });
  if (!response.ok) {
    // Keep Resend's explanation for the logs, minus any email address in it.
    const reason = (await response.text()).slice(0, 300).replace(/[^\s@"'<>]+@[^\s@"'<>]+/g, "[email]");
    throw new Error(`Resend answered HTTP ${response.status}: ${reason}`);
  }
}
