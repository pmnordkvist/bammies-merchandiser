import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code");
  const error = searchParams.get("error");

  if (error) {
    return new Response(`OAuth error: ${error}`, { status: 400 });
  }

  if (!code) {
    return new Response("No code received", { status: 400 });
  }

  // Exchange code for access token
  const clientId = process.env.SHOPIFY_CLIENT_ID!;
  const clientSecret = process.env.SHOPIFY_CLIENT_SECRET!;
  const shop = process.env.SHOPIFY_STORE_DOMAIN!;

  const tokenRes = await fetch(
    `https://${shop}/admin/oauth/access_token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
      }),
    }
  );

  const data = await tokenRes.json() as { access_token?: string; error?: string };

  if (!tokenRes.ok || !data.access_token) {
    return new Response(
      `Token exchange failed: ${JSON.stringify(data)}`,
      { status: 500 }
    );
  }

  return new Response(
    `
    <html><body style="font-family:monospace;padding:2rem;background:#111;color:#0f0">
      <h2 style="color:white">✅ Access Token Retrieved!</h2>
      <p style="color:#aaa">Add this to your <code>.env.local</code>:</p>
      <pre style="background:#222;padding:1rem;border-radius:8px;font-size:1.1rem">
SHOPIFY_ADMIN_ACCESS_TOKEN=${data.access_token}</pre>
      <p style="color:#f88">⚠️ Delete <code>app/api/shopify-callback/route.ts</code> after copying the token.</p>
    </body></html>
    `,
    { headers: { "Content-Type": "text/html" } }
  );
}
