const ROLE_PAGES = {
  admin: "dashboard/admin.html",
  staff: "dashboard/staff.html",
  user:  "home.html"
};

const IN_DASHBOARD = window.location.pathname.includes("/dashboard/");
const ROOT = IN_DASHBOARD ? "../" : "";

function startSession(user) {
  const session = { id: user.id, username: user.username };
  sessionStorage.setItem("session", JSON.stringify(session));
  return { id: user.id, username: user.username, role: user.role, name: user.fullName };
}

async function login(identifier, password) {
  const user = await Database.authenticate(identifier, password);
  return user ? startSession(user) : null;
}

async function register(details) {
  await Database.createUser({
    fullName: details.fullName,
    username: details.username,
    email: details.email,
    password: details.password,
    role: "user"
  });
}

function getSession() {
  let saved = null;
  try { saved = JSON.parse(sessionStorage.getItem("session")); } catch (e) {  }

  const user = saved && Database.getUserById(saved.id);
  if (user && user.username === saved.username && ROLE_PAGES[user.role]) {
    return { id: user.id, username: user.username, role: user.role, name: user.fullName };
  }
  sessionStorage.removeItem("session");
  return null;
}

function dashboardUrl(role) {
  return ROOT + ROLE_PAGES[role];
}

function openDashboard(role) {
  window.location.replace(dashboardUrl(role));
}

function requireRole(role) {
  const guard = function () {
    const session = getSession();
    if (!session) {
      window.location.replace(ROOT + "index.html");
      return null;
    }
    if (session.role !== role) {
      window.location.replace(dashboardUrl(session.role));
      return null;
    }
    document.documentElement.style.visibility = "visible";
    return session;
  };

  document.documentElement.style.visibility = "hidden";
  window.addEventListener("pageshow", function (e) { if (e.persisted) guard(); });
  return guard();
}

function logout() {
  sessionStorage.removeItem("session");
  window.location.replace(ROOT + "index.html");
}
