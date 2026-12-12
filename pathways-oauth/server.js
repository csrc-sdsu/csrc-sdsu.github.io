import "dotenv/config";
import express from "express";
import session from "express-session";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
const port = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

const requiredEnvironment = [
  "GITHUB_CLIENT_ID",
  "GITHUB_CLIENT_SECRET",
  "GITHUB_CALLBACK_URL",
  "SESSION_SECRET"
];

const missingEnvironment = requiredEnvironment.filter((name) => !process.env[name]);
if (missingEnvironment.length > 0) {
  console.error(`Missing environment variables: ${missingEnvironment.join(", ")}`);
  console.error("Copy .env.example to .env and fill in the GitHub OAuth values.");
  process.exit(1);
}

if (isProduction) app.set("trust proxy", 1);

app.use(express.json());
app.use(
  session({
    // Temporary in-memory session for the local proof of concept only.
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: isProduction,
      maxAge: 1000 * 60 * 60 * 8
    }
  })
);
app.use(express.static(path.join(__dirname, "public")));

function buildGitHubAuthorizationUrl(state) {
  const params = new URLSearchParams({
    client_id: process.env.GITHUB_CLIENT_ID,
    redirect_uri: process.env.GITHUB_CALLBACK_URL,
    scope: "read:user user:email",
    state
  });
  return `https://github.com/login/oauth/authorize?${params.toString()}`;
}

async function exchangeCodeForAccessToken(code) {
  const response = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      client_id: process.env.GITHUB_CLIENT_ID,
      client_secret: process.env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: process.env.GITHUB_CALLBACK_URL
    })
  });

  const data = await response.json();
  if (!response.ok || data.error || !data.access_token) {
    throw new Error(data.error_description || "GitHub token exchange failed");
  }
  return data.access_token;
}

async function githubApi(pathname, accessToken) {
  const response = await fetch(`https://api.github.com${pathname}`, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${accessToken}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "mole-github-oauth-demo"
    }
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "GitHub API request failed");
  return data;
}

function choosePrimaryEmail(emails) {
  if (!Array.isArray(emails)) return null;
  return (
    emails.find((email) => email.primary && email.verified)?.email ||
    emails.find((email) => email.verified)?.email ||
    emails[0]?.email ||
    null
  );
}

// Starts the GitHub authorization-code flow.
app.get("/auth/github", (req, res) => {
  const state = crypto.randomBytes(32).toString("hex");
  req.session.oauthState = state;
  res.redirect(buildGitHubAuthorizationUrl(state));
});

// GitHub redirects to this endpoint after the user approves or denies access.
app.get("/auth/github/callback", async (req, res) => {
  const { code, state, error, error_description: errorDescription } = req.query;

  if (error) {
    return res.redirect(`/?authError=${encodeURIComponent(errorDescription || error)}`);
  }

  if (!code || !state || state !== req.session.oauthState) {
    return res.status(400).send("Invalid or missing OAuth state/code.");
  }

  delete req.session.oauthState;

  try {
    const accessToken = await exchangeCodeForAccessToken(code);
    const githubUser = await githubApi("/user", accessToken);
    const githubEmails = await githubApi("/user/emails", accessToken);

    // No database is used in this demo. This session exists only in memory.
    req.session.user = {
      githubId: githubUser.id,
      username: githubUser.login,
      displayName: githubUser.name || githubUser.login,
      email: choosePrimaryEmail(githubEmails),
      avatarUrl: githubUser.avatar_url
    };

    // The access token is deliberately not stored in the session for this demo.
    return res.redirect("/");
  } catch (requestError) {
    console.error("GitHub OAuth error:", requestError);
    return res.redirect("/?authError=GitHub%20authentication%20failed");
  }
});

app.get("/api/me", (req, res) => {
  if (!req.session.user) return res.json({ authenticated: false });
  return res.json({ authenticated: true, user: req.session.user });
});

app.post("/auth/logout", (req, res) => {
  req.session.destroy((error) => {
    if (error) return res.status(500).json({ error: "Could not log out" });
    res.clearCookie("connect.sid");
    return res.json({ ok: true });
  });
});

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "mole-github-oauth-demo" });
});

app.listen(port, () => {
  console.log(`MOLE OAuth demo running at http://localhost:${port}`);
  console.log(`OAuth callback: ${process.env.GITHUB_CALLBACK_URL}`);
});
