"use strict";

/* ------------------------------------------------------------------
   SETTINGS: change these to your real details
------------------------------------------------------------------ */
const CONFIG = {
  email: "your-email@example.com",
  github: "https://github.com/your-username",
  linkedin: "https://www.linkedin.com/in/your-username",
  // Put your GitHub username here (for example "albert") to show your
  // latest public repositories on the Work page. Leave "" to hide them.
  githubUsername: "",
};

/* ------------------------------------------------------------------
   DATA: the page content is built from these lists
------------------------------------------------------------------ */
const ROLES = [
  "Software engineer",
  "Backend developer",
  "Go developer",
  "Payment systems builder",
];

const SKILLS = [
  { title: "Languages and frameworks", items: ["Go", "Gin web framework", "HTML and CSS", "JavaScript", "JSON and REST design"] },
  { title: "Backend practices", items: ["Input validation", "HTTP clients with timeouts", "Third-party API integration", "Error handling and logging"] },
  { title: "Tooling and security", items: ["Git and GitHub", "Environment variables with .env", "Secrets kept out of source code", "Command line workflows"] },
];

const PROJECTS = [
  {
    name: "Mobile Money Payment API",
    tag: "Go · Gin · Campay",
    text: "A small web service that lets an app collect payments through mobile money. A client sends a phone number, an amount and a description, and the service starts the transaction with Campay and lets the client check its final status.",
    points: [
      "Validates every request and rejects missing or invalid fields with a clear error.",
      "Cleans phone numbers and creates a unique external reference for each payment.",
      "Loads the API key from a .env file, so no secret is stored in the code or logged.",
      "Sets a 15-second timeout on provider calls and returns the provider’s own errors to the caller.",
    ],
    stack: ["Go", "Gin", "godotenv", "net/http", "Campay API"],
  },
];

const PAGE_TITLES = {
  home: "Home",
  about: "About",
  skills: "Skills",
  work: "Work",
  goals: "Goals",
  contact: "Contact",
};

/* ------------------------------------------------------------------
   SMALL HELPER: build an element safely (no raw HTML from data)
------------------------------------------------------------------ */
function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === "text") node.textContent = value;
    else if (key === "class") node.className = value;
    else node.setAttribute(key, value);
  }
  for (const child of [].concat(children)) node.append(child);
  return node;
}

const $ = (selector) => document.querySelector(selector);

/* ------------------------------------------------------------------
   1. Greeting based on the visitor's local time
------------------------------------------------------------------ */
function showGreeting() {
  const hour = new Date().getHours();
  let word = "Good evening";
  if (hour < 12) word = "Good morning";
  else if (hour < 18) word = "Good afternoon";
  const box = $("#greeting");
  if (box) box.textContent = word + ", I’m";
}

/* ------------------------------------------------------------------
   2. Typing effect for the role under my name
------------------------------------------------------------------ */
function startTyping() {
  const target = $("#typed");
  if (!target) return;

  // Visitors who prefer less motion just see the first role.
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    target.textContent = ROLES[0];
    return;
  }

  let roleIndex = 0;
  let letters = 0;
  let deleting = false;

  function tick() {
    const word = ROLES[roleIndex];
    letters += deleting ? -1 : 1;
    target.textContent = word.slice(0, letters);

    let delay = deleting ? 40 : 85;
    if (!deleting && letters === word.length) {
      deleting = true;
      delay = 1600;
    } else if (deleting && letters === 0) {
      deleting = false;
      roleIndex = (roleIndex + 1) % ROLES.length;
      delay = 350;
    }
    setTimeout(tick, delay);
  }
  tick();
}

/* ------------------------------------------------------------------
   3. Skills page: built from data, with a live search box
------------------------------------------------------------------ */
function renderSkills() {
  const list = $("#skills-list");
  if (!list) return;
  list.replaceChildren();

  for (const group of SKILLS) {
    const ul = el("ul", {}, group.items.map((item) => el("li", { text: item })));
    list.append(el("div", { class: "skill" }, [el("h3", { text: group.title }), ul]));
  }

  const search = $("#skill-search");
  const empty = $("#skill-empty");
  if (!search) return;

  search.addEventListener("input", () => {
    const term = search.value.trim().toLowerCase();
    let anyVisible = false;

    list.querySelectorAll(".skill").forEach((card) => {
      let cardHasMatch = false;
      card.querySelectorAll("li").forEach((li) => {
        const match = li.textContent.toLowerCase().includes(term);
        li.hidden = !match;
        if (match) cardHasMatch = true;
      });
      card.hidden = !cardHasMatch;
      if (cardHasMatch) anyVisible = true;
    });

    if (empty) empty.hidden = anyVisible;
  });
}

/* ------------------------------------------------------------------
   4. Work page: projects built from data
------------------------------------------------------------------ */
function renderProjects() {
  const box = $("#projects");
  if (!box) return;
  box.replaceChildren();

  for (const project of PROJECTS) {
    const left = el("div", {}, [
      el("h3", { text: project.name }),
      el("p", { class: "tag", text: project.tag }),
      el("p", { text: project.text }),
      el("ul", {}, project.points.map((point) => el("li", { text: point }))),
    ]);
    const right = el("div", { class: "side" }, [
      el("h4", { text: "Built with" }),
      el("ul", { class: "stack" }, project.stack.map((item) => el("li", { text: item }))),
    ]);
    box.append(el("article", { class: "project" }, [left, right]));
  }
}

/* ------------------------------------------------------------------
   5. Live data: latest public repositories from GitHub
------------------------------------------------------------------ */
async function loadRepos() {
  const wrap = $("#repos-wrap");
  const list = $("#repos");
  if (!wrap || !list || !CONFIG.githubUsername) return;

  try {
    const url = "https://api.github.com/users/" + encodeURIComponent(CONFIG.githubUsername) + "/repos?sort=updated&per_page=12";
    const response = await fetch(url);
    if (!response.ok) throw new Error("GitHub returned " + response.status);

    const repos = (await response.json()).filter((repo) => !repo.fork).slice(0, 6);
    if (repos.length === 0) return;

    for (const repo of repos) {
      const meta = [repo.language, "★ " + repo.stargazers_count].filter(Boolean).join(" · ");
      list.append(
        el("div", { class: "skill repo" }, [
          el("h3", {}, [el("a", { href: repo.html_url, target: "_blank", rel: "noopener", text: repo.name })]),
          el("p", { text: repo.description || "No description yet." }),
          el("p", { class: "tag", text: meta }),
        ])
      );
    }
    wrap.hidden = false;
  } catch (error) {
    // If GitHub is unreachable the section simply stays hidden.
    console.warn("Could not load repositories:", error);
  }
}

/* ------------------------------------------------------------------
   6. Light and dark theme, remembered between visits
------------------------------------------------------------------ */
function setupTheme() {
  const button = $("#theme-toggle");
  if (!button) return;

  let saved = null;
  try { saved = localStorage.getItem("theme"); } catch (e) { /* storage may be blocked */ }

  function apply(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    button.textContent = theme === "dark" ? "Light mode" : "Dark mode";
    button.setAttribute("aria-pressed", String(theme === "light"));
  }

  apply(saved === "light" ? "light" : "dark");

  button.addEventListener("click", () => {
    const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    apply(next);
    try { localStorage.setItem("theme", next); } catch (e) { /* ignore */ }
  });
}

/* ------------------------------------------------------------------
   7. Page titles and scroll position when the visitor changes page
------------------------------------------------------------------ */
function setupNavigation() {
  function update() {
    const id = location.hash.replace("#", "") || "home";
    const name = PAGE_TITLES[id] || "Home";
    document.title = name + " | Albert Ekema Ewoko Jr.";
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", update);
  update();
}

/* ------------------------------------------------------------------
   8. Contact form: checks the fields, then opens the visitor's email app
------------------------------------------------------------------ */
function setupContactForm() {
  const form = $("#contact-form");
  const message = $("#form-msg");
  if (!form) return;

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = form.elements.name.value.trim();
    const email = form.elements.email.value.trim();
    const text = form.elements.message.value.trim();

    const emailLooksValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    message.className = "form-msg error";

    if (name.length < 2) { message.textContent = "Please enter your name."; form.elements.name.focus(); return; }
    if (!emailLooksValid) { message.textContent = "Please enter a valid email address."; form.elements.email.focus(); return; }
    if (text.length < 10) { message.textContent = "Please write a message of at least 10 characters."; form.elements.message.focus(); return; }

    const subject = "Portfolio message from " + name;
    const body = text + "\n\nFrom: " + name + " (" + email + ")";
    location.href = "mailto:" + CONFIG.email + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);

    message.className = "form-msg ok";
    message.textContent = "Thank you, " + name + ". Your email app should open now so you can send the message.";
    form.reset();
  });
}

/* ------------------------------------------------------------------
   9. Fill in links and the year from the settings
------------------------------------------------------------------ */
function applySettings() {
  document.querySelectorAll('a[href^="mailto:"]').forEach((a) => { a.href = "mailto:" + CONFIG.email; });
  document.querySelectorAll("[data-github]").forEach((a) => { a.href = CONFIG.github; });
  document.querySelectorAll("[data-linkedin]").forEach((a) => { a.href = CONFIG.linkedin; });
  const year = $("#year");
  if (year) year.textContent = new Date().getFullYear();
}

/* ------------------------------------------------------------------
   START: run everything once the page is ready
------------------------------------------------------------------ */
document.addEventListener("DOMContentLoaded", () => {
  setupTheme();
  applySettings();
  showGreeting();
  startTyping();
  renderSkills();
  renderProjects();
  loadRepos();
  setupNavigation();
  setupContactForm();
});
