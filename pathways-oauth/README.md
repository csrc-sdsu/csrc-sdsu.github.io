# MOLE OSE GitHub OAuth Local Demo

This is a database-free proof of concept for signing into the MOLE OSE learning pathways with GitHub.

## What this demo does

- Shows a MOLE OSE sign-in page.
- Redirects the user to GitHub for authorization.
- Uses the GitHub authorization-code flow.
- Requests only `read:user user:email`.
- Displays the authenticated GitHub user ID, username, name, avatar, and email when available.
- Displays Beginner, Intermediate, and Advanced pathway cards after authentication.
- Stores the authenticated user only in a temporary server session.
- Does not store passwords.
- Does not use a database.
- Does not request private repository access.

The default Express session store is intended only for local testing. Add a persistent session store and database in a later MOLE integration phase.

## Requirements

- Node.js 18 or newer.
- A GitHub account that can create an OAuth App for development.

## 1. Install dependencies

From this directory:

```bash
npm install
```

## 2. Register the GitHub OAuth App

1. Sign in to GitHub.
2. Open **Settings**.
3. Open **Developer settings**.
4. Open **OAuth Apps**.
5. Select **New OAuth App**.
6. Enter the following values:

```text
Application name: MOLE OSE Local Demo
Homepage URL: http://localhost:3000
Authorization callback URL: http://localhost:3000/auth/github/callback
```

7. Create the application.
8. Copy the generated **Client ID**.
9. Generate a **Client secret** and copy it immediately.

The callback URL must exactly match the value registered in GitHub.

## 3. Create the environment file

Copy the example file:

```bash
cp .env.example .env
```

On Windows PowerShell, use:

```powershell
Copy-Item .env.example .env
```

Then edit `.env`:

```text
PORT=3000
NODE_ENV=development
GITHUB_CLIENT_ID=your_client_id
GITHUB_CLIENT_SECRET=your_client_secret
GITHUB_CALLBACK_URL=http://localhost:3000/auth/github/callback
SESSION_SECRET=generate_a_long_random_value
```

Do not commit `.env` to GitHub. It is already listed in `.gitignore`.

## 4. Start the application

```bash
npm start
```

Open:

```text
http://localhost:3000
```

Click **Sign in with GitHub** and approve the requested permissions.

## 5. Expected demonstration

After successful authorization, the page should show:

- GitHub user ID.
- GitHub username.
- Display name.
- Email, if GitHub makes one available through the requested scope.
- Beginner, Intermediate, and Advanced pathway cards.

The user’s GitHub password is handled only by GitHub. This application receives an OAuth authorization response and never receives the password.

## Local endpoints

```text
GET  /                     Frontend
GET  /auth/github          Starts GitHub authorization
GET  /auth/github/callback Handles GitHub callback
GET  /api/me               Returns the current temporary session
POST /auth/logout          Destroys the temporary session
GET  /health               Health check
```

## How this will later integrate with MOLE

The frontend can move into `csrc-sdsu/csrc-sdsu.github.io`. The OAuth backend can remain in a protected backend/serverless deployment, even if its source code is kept in the same repository. The MOLE repository will remain the source of truth for the technical documentation and learning-path metadata.

Later phases can add:

- A user database.
- Persistent sessions.
- Beginner/intermediate/advanced completion tracking.
- Exercises and quiz results.
- Links to the Read the Docs pages.

## Security notes

- Never commit `.env`.
- Never put `GITHUB_CLIENT_SECRET` in frontend JavaScript.
- Keep the `state` validation in place.
- Use HTTPS in production.
- Use a persistent, secure session store in production instead of the default in-memory session store.
- Continue requesting only the permissions the MOLE pathway needs.
