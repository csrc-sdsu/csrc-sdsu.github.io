const statusElement = document.querySelector("#status");
const loginButton = document.querySelector("#login-button");
const logoutButton = document.querySelector("#logout-button");
const profilePanel = document.querySelector("#profile-panel");
const pathwaysPanel = document.querySelector("#pathways-panel");

function setStatus(message, type = "") {
  statusElement.textContent = message;
  statusElement.className = `status ${type}`;
}

function showAuthenticatedUser(user) {
  loginButton.hidden = true;
  logoutButton.hidden = false;
  profilePanel.hidden = false;
  pathwaysPanel.hidden = false;

  document.querySelector("#avatar").src = user.avatarUrl;
  document.querySelector("#display-name").textContent = user.displayName;
  document.querySelector("#username").textContent = `@${user.username}`;
  document.querySelector("#github-id").textContent = user.githubId;
  document.querySelector("#email").textContent = user.email || "Not available";
  setStatus("GitHub authentication succeeded.", "success");
}

function showSignedOut() {
  loginButton.hidden = false;
  logoutButton.hidden = true;
  profilePanel.hidden = true;
  pathwaysPanel.hidden = true;
  setStatus("You are not signed in.");
}

async function loadCurrentUser() {
  const response = await fetch("/api/me", { credentials: "include" });
  if (!response.ok) throw new Error("Could not check the current session.");
  const data = await response.json();
  if (data.authenticated) showAuthenticatedUser(data.user);
  else showSignedOut();
}

logoutButton.addEventListener("click", async () => {
  await fetch("/auth/logout", { method: "POST", credentials: "include" });
  showSignedOut();
});

document.querySelectorAll(".pathway-button").forEach((button) => {
  button.addEventListener("click", () => {
    setStatus(`${button.dataset.level} pathway selected.`, "success");
  });
});

const authError = new URLSearchParams(window.location.search).get("authError");
if (authError) {
  setStatus(`Authentication was not completed: ${authError}`, "error");
  window.history.replaceState({}, document.title, "/");
}

loadCurrentUser().catch((error) => {
  console.error(error);
  setStatus("The local authentication service is not available.", "error");
});
