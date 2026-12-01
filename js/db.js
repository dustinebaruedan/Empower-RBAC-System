const Database = (function () {
  const KEY = "empower_db_v2";

  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY));
      if (d && d.users && d.roles) return d;
    } catch (e) { 

    }
    return null;
  }
  function save(d) { localStorage.setItem(KEY, JSON.stringify(d)); }

  function toHex(buf) {
    return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, "0"); }).join("");
  }
  function randomSalt() {
    const a = new Uint8Array(16);
    crypto.getRandomValues(a);
    return toHex(a);
  }
  async function hash(password, salt) {
    const text = salt + ":" + password;
    if (typeof crypto !== "undefined" && crypto.subtle) {
      return toHex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
    }

    let h = 5381;
    for (const c of text) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0;
    return "weak-" + h.toString(16);
  }

  const norm = function (s) { return String(s || "").trim().toLowerCase(); };

  function pub(d, u) {
    return {
      id: u.id,
      fullName: u.full_name,
      username: u.username,
      email: u.email,
      role: d.roles.find(function (r) { return r.id === u.role_id; }).name,
      createdAt: u.created_at
    };
  }

  async function init() {
    if (load()) return;
    const d = {
      roles: [
        { id: 1, name: "admin" },
        { id: 2, name: "staff" },
        { id: 3, name: "user" }
      ],
      users: [],
      nextUserId: 1
    };
    const salt = randomSalt();
    d.users.push({
      id: d.nextUserId++,
      full_name: "Baruedan Admin",
      username: "admin",
      email: "admin@gmail.com",
      password_hash: await hash("admin123", salt),
      salt: salt,
      role_id: 1,
      created_at: new Date().toISOString()
    });
    save(d);
  }
  const ready = init();

  async function createUser(input) {
    await ready;
    const fullName = String(input.fullName || "").trim();
    const username = String(input.username || "").trim();
    const email = String(input.email || "").trim();
    const password = String(input.password || "");
    const roleName = input.role || "user";

    if (fullName.length < 2) throw new Error("Please enter your full name.");
    if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) throw new Error("Username must be 3-20 characters: letters, numbers or underscore.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Please enter a valid email address.");
    if (password.length < 8) throw new Error("Password must be at least 8 characters.");

    const d = load();
    const role = d.roles.find(function (r) { return r.name === roleName; });
    if (!role) throw new Error("Unknown role.");
    if (d.users.some(function (u) { return norm(u.username) === norm(username); })) throw new Error("That username is already taken.");
    if (d.users.some(function (u) { return norm(u.email) === norm(email); })) throw new Error("An account with that email already exists.");

    const salt = randomSalt();
    const row = {
      id: d.nextUserId++,
      full_name: fullName,
      username: username,
      email: email,
      password_hash: await hash(password, salt),
      salt: salt,
      role_id: role.id,
      created_at: new Date().toISOString()
    };
    d.users.push(row);
    save(d);
    return pub(d, row);
  }

  async function authenticate(identifier, password) {
    await ready;
    const d = load();
    const id = norm(identifier);
    const row = d.users.find(function (u) { return norm(u.username) === id || norm(u.email) === id; });
    if (!row) return null;
    const attempt = await hash(String(password || ""), row.salt);
    return attempt === row.password_hash ? pub(d, row) : null;
  }

  function getUserById(id) {
    const d = load();
    if (!d) return null;
    const row = d.users.find(function (u) { return u.id === id; });
    return row ? pub(d, row) : null;
  }

  function listUsers() {
    const d = load();
    return d ? d.users.map(function (u) { return pub(d, u); }) : [];
  }

  function adminCount(d) {
    return d.users.filter(function (u) { return u.role_id === 1; }).length;
  }

  function setRole(userId, roleName) {
    const d = load();
    const row = d.users.find(function (u) { return u.id === userId; });
    const role = d.roles.find(function (r) { return r.name === roleName; });
    if (!row || !role) throw new Error("User or role not found.");
    if (row.role_id === 1 && role.id !== 1 && adminCount(d) <= 1) throw new Error("At least one admin must remain.");
    row.role_id = role.id;
    save(d);
    return pub(d, row);
  }

  function deleteUser(userId) {
    const d = load();
    const row = d.users.find(function (u) { return u.id === userId; });
    if (!row) throw new Error("User not found.");
    if (row.role_id === 1 && adminCount(d) <= 1) throw new Error("At least one admin must remain.");
    d.users = d.users.filter(function (u) { return u.id !== userId; });
    save(d);
  }

  return {
    ready: ready,
    createUser: createUser,
    authenticate: authenticate,
    getUserById: getUserById,
    listUsers: listUsers,
    setRole: setRole,
    deleteUser: deleteUser
  };
})();
