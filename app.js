const API = "https://script.google.com/macros/s/AKfycbzRPUx9XvZsD_WwdeObTbUwSjf9KZyMpATASp2Gs3tBCeUl7pzRvc02gr7br4WKzF9GQw/exec";
const userKey = "bp_current_user";

function getCurrentUser() {
  return localStorage.getItem(userKey) || "";
}

function setCurrentUser(email) {
  localStorage.setItem(userKey, email);
}

function clearCurrentUser() {
  localStorage.removeItem(userKey);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function apiGet(action) {
  const response = await fetch(`${API}?action=${encodeURIComponent(action)}`);
  if (!response.ok) {
    throw new Error("Ошибка соединения с базой данных.");
  }
  return response.json();
}

async function apiPost(payload) {
  const response = await fetch(API, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error("Ошибка отправки данных.");
  }
  try {
    return await response.json();
  } catch (_) {
    return { ok: true };
  }
}

function requireAuth() {
  if (!getCurrentUser()) {
    location.href = "login.html";
    return false;
  }
  return true;
}

function mountNav(currentPage) {
  const nav = document.getElementById("menu");
  if (!nav) return;

  const links = [
    { href: "garden.html", label: "Мой сад", key: "garden" },
    { href: "catalog.html", label: "Каталог идей", key: "catalog" },
    { href: "favorites.html", label: "Избранное", key: "favorites" },
    { href: "profile.html", label: "Профиль", key: "profile" },
  ];

  nav.innerHTML = links
    .map((item) => {
      const active = item.key === currentPage ? "active" : "";
      return `<a href="${item.href}" class="${active}">${item.label}</a>`;
    })
    .join("");
}

function setAlert(targetId, text, type = "error") {
  const el = document.getElementById(targetId);
  if (!el) return;
  el.className = `alert ${type}`;
  el.textContent = text;
}

function clearAlert(targetId) {
  const el = document.getElementById(targetId);
  if (!el) return;
  el.textContent = "";
  el.className = "alert";
}

function parseRows(rows) {
  if (!Array.isArray(rows)) return [];
  return rows.slice(1);
}

function normalizeId(value) {
  return String(value ?? "").trim();
}

function formatDateTime(value) {
  if (!value) return "нет данных";
  const raw = String(value).trim();
  if (!raw) return "нет данных";

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;

  const hasTime = raw.includes("T") || /\d{1,2}:\d{2}/.test(raw);
  if (hasTime) {
    return parsed.toLocaleString("ru-RU", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  return parsed.toLocaleDateString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function extractUrl(value) {
  if (!value) return "";
  const text = String(value).trim();
  const imageFormula = text.match(/=IMAGE\(\s*"([^"]+)"/i);
  if (imageFormula) return imageFormula[1];
  const plainUrl = text.match(/https?:\/\/[^\s)"']+/i);
  return plainUrl ? plainUrl[0] : "";
}

function normalizeImageUrl(rawUrl) {
  if (!rawUrl) return "";
  let url = rawUrl.trim();

  const fileMatch = url.match(/drive\.google\.com\/file\/d\/([^/]+)/i);
  if (fileMatch) {
    return `https://drive.google.com/uc?export=view&id=${fileMatch[1]}`;
  }

  const openMatch = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (/drive\.google\.com\/open/i.test(url) && openMatch) {
    return `https://drive.google.com/uc?export=view&id=${openMatch[1]}`;
  }

  if (/docs\.google\.com/i.test(url) && openMatch) {
    return `https://drive.google.com/uc?export=view&id=${openMatch[1]}`;
  }

  return url;
}

function findCompositionImage(row) {
  if (!Array.isArray(row)) return "";
  for (const cell of row.slice(1)) {
    const extracted = extractUrl(cell);
    if (!extracted) continue;
    const normalized = normalizeImageUrl(extracted);
    if (normalized) return normalized;
  }
  return "";
}

function getReminderMap() {
  return JSON.parse(localStorage.getItem("bp_reminders") || "{}");
}

function setReminder(plantId, value) {
  const map = getReminderMap();
  map[plantId] = value;
  localStorage.setItem("bp_reminders", JSON.stringify(map));
}

function getReminder(plantId, fallback = "weekly") {
  const map = getReminderMap();
  return map[plantId] || fallback;
}

function addDays(baseIso, days) {
  const d = baseIso ? new Date(baseIso) : new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function nextDateByFrequency(lastDate, frequency) {
  if (frequency === "daily") return addDays(lastDate, 1);
  if (frequency === "monthly") return addDays(lastDate, 30);
  return addDays(lastDate, 7);
}

function getPageName() {
  return (location.pathname.split("/").pop() || "index.html").toLowerCase();
}

document.addEventListener("DOMContentLoaded", () => {
  const page = getPageName();
  if (page === "index.html") initLanding();
  if (page === "register.html") initRegister();
  if (page === "login.html") initLogin();
  if (page === "garden.html") initGarden();
  if (page === "plant.html") initPlantPage();
  if (page === "catalog.html") initCatalog();
  if (page === "favorites.html") initFavorites();
  if (page === "profile.html") initProfile();
});

function initLanding() {
  const user = getCurrentUser();
  if (user) {
    location.href = "garden.html";
  }
}

function initRegister() {
  const form = document.getElementById("registerForm");
  if (!form) return;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearAlert("registerAlert");
    const email = document.getElementById("regEmail").value.trim();
    const password = document.getElementById("regPass").value.trim();

    if (!email || !password) {
      setAlert("registerAlert", "Заполните email и пароль.");
      return;
    }

    try {
      await apiPost({ action: "register", email, password });
      setCurrentUser(email);
      location.href = "garden.html";
    } catch (error) {
      setAlert("registerAlert", error.message || "Ошибка регистрации.");
    }
  });
}

function initLogin() {
  const form = document.getElementById("loginForm");
  if (!form) return;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearAlert("loginAlert");

    const email = document.getElementById("logEmail").value.trim();
    const password = document.getElementById("logPass").value.trim();
    if (!email || !password) {
      setAlert("loginAlert", "Введите email и пароль.");
      return;
    }

    try {
      let valid = false;

      try {
        const loginResult = await apiPost({ action: "login", email, password });
        valid = !!(loginResult && (loginResult.ok || loginResult.success));
      } catch (_) {
        valid = false;
      }

      if (!valid) {
        const usersRows = parseRows(await apiGet("getUsers"));
        valid = usersRows.some((row) => row[1] === email && row[2] === password);
      }

      if (!valid) {
        setAlert("loginAlert", "Неверный email или пароль.");
        return;
      }

      setCurrentUser(email);
      location.href = "garden.html";
    } catch (error) {
      setAlert("loginAlert", error.message || "Ошибка входа.");
    }
  });
}

async function initGarden() {
  if (!requireAuth()) return;
  mountNav("garden");

  const email = getCurrentUser();
  const welcome = document.getElementById("welcomeEmail");
  if (welcome) welcome.textContent = email;

  const list = document.getElementById("plantsList");
  const modal = document.getElementById("addPlantModal");
  const openBtn = document.getElementById("openAddPlant");
  const closeBtn = document.getElementById("closeAddPlant");
  const cancelBtn = document.getElementById("cancelAddPlant");
  const form = document.getElementById("addPlantForm");

  const closeModal = () => modal?.classList.remove("show");
  const openModal = () => modal?.classList.add("show");

  openBtn?.addEventListener("click", openModal);
  closeBtn?.addEventListener("click", closeModal);
  cancelBtn?.addEventListener("click", closeModal);

  async function loadPlants() {
    try {
      const rows = parseRows(await apiGet("getPlants"));
      const myPlants = rows.filter((row) => row[2] === email);
      const count = document.getElementById("plantsCount");
      if (count) count.textContent = String(myPlants.length);

      if (!list) return;
      if (!myPlants.length) {
        list.innerHTML = '<div class="empty">Пока нет растений. Добавьте первое растение.</div>';
        return;
      }

      list.innerHTML = myPlants
        .map((p) => {
          const id = p[0];
          const name = p[1] || "Без названия";
          const last = formatDateTime(p[4]);
          const reminder = getReminder(id, p[3] || "weekly");
          const next = formatDateTime(nextDateByFrequency(p[4], reminder));
          return `
            <div class="plant-card">
              <div class="row" style="justify-content:space-between;">
                <h3 style="margin:0;">${escapeHtml(name)}</h3>
                <span class="badge">Следующий полив: ${escapeHtml(next)}</span>
              </div>
              <p class="muted">Последний полив: ${escapeHtml(last)}</p>
              <div class="row">
                <button class="btn primary" data-water="${escapeHtml(id)}">Отметить как выполнено</button>
                <a class="btn secondary" href="plant.html?id=${encodeURIComponent(id)}">Открыть страницу растения</a>
              </div>
            </div>
          `;
        })
        .join("");

      list.querySelectorAll("[data-water]").forEach((button) => {
        button.addEventListener("click", async () => {
          const plantId = button.getAttribute("data-water");
          try {
            await apiPost({ action: "waterPlant", plant_id: plantId });
            await loadPlants();
          } catch (error) {
            setAlert("gardenAlert", error.message || "Не удалось обновить полив.");
          }
        });
      });
    } catch (error) {
      if (list) list.innerHTML = '<div class="empty">Не удалось загрузить список растений.</div>';
    }
  }

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearAlert("gardenAlert");
    const name = document.getElementById("plantName").value.trim();
    if (!name) {
      setAlert("gardenAlert", "Введите название растения.");
      return;
    }

    try {
      await apiPost({
        action: "addPlant",
        name,
        user_email: email,
        frequency: "weekly",
      });
      form.reset();
      closeModal();
      await loadPlants();
    } catch (error) {
      setAlert("gardenAlert", error.message || "Не удалось добавить растение.");
    }
  });

  await loadPlants();
}

async function initPlantPage() {
  if (!requireAuth()) return;
  mountNav("garden");

  const params = new URLSearchParams(location.search);
  const id = params.get("id");
  if (!id) {
    location.href = "garden.html";
    return;
  }

  const nameEl = document.getElementById("plantTitle");
  const lastEl = document.getElementById("lastWater");
  const nextEl = document.getElementById("nextWater");
  const reminderEl = document.getElementById("reminderValue");
  const doneBtn = document.getElementById("markDone");
  const openReminder = document.getElementById("openReminder");
  const reminderModal = document.getElementById("reminderModal");
  const closeReminder = document.getElementById("closeReminder");
  const cancelReminder = document.getElementById("cancelReminder");
  const reminderForm = document.getElementById("reminderForm");
  const reminderSelect = document.getElementById("frequency");

  const closeModal = () => reminderModal?.classList.remove("show");
  const openModal = () => reminderModal?.classList.add("show");
  openReminder?.addEventListener("click", openModal);
  closeReminder?.addEventListener("click", closeModal);
  cancelReminder?.addEventListener("click", closeModal);

  async function loadOne() {
    try {
      const rows = parseRows(await apiGet("getPlants"));
      const plant = rows.find((row) => normalizeId(row[0]) === normalizeId(id));
      if (!plant) {
        setAlert("plantAlert", "Растение не найдено.");
        return;
      }

      const name = plant[1] || "Без названия";
      const last = formatDateTime(plant[4]);
      const reminder = getReminder(id, plant[3] || "weekly");
      const next = formatDateTime(nextDateByFrequency(plant[4], reminder));

      if (nameEl) nameEl.textContent = name;
      if (lastEl) lastEl.textContent = last;
      if (nextEl) nextEl.textContent = next;
      if (reminderEl) reminderEl.textContent = reminder;
      if (reminderSelect) reminderSelect.value = reminder;
    } catch (error) {
      setAlert("plantAlert", "Не удалось загрузить данные растения.");
    }
  }

  doneBtn?.addEventListener("click", async () => {
    clearAlert("plantAlert");
    try {
      await apiPost({ action: "waterPlant", plant_id: id });
      await loadOne();
      setAlert("plantAlert", "Действие отмечено.", "success");
    } catch (error) {
      setAlert("plantAlert", "Ошибка обновления статуса.");
    }
  });

  reminderForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const frequency = reminderSelect?.value || "weekly";
    setReminder(id, frequency);
    try {
      await apiPost({ action: "updateReminder", plant_id: id, frequency });
    } catch (_) {
      // Some backend versions may not expose updateReminder; local fallback keeps UX working.
    }
    closeModal();
    await loadOne();
    setAlert("plantAlert", "Напоминание обновлено.", "success");
  });

  await loadOne();
}

async function initCatalog() {
  if (!requireAuth()) return;
  mountNav("catalog");

  const list = document.getElementById("catalogList");
  const user = getCurrentUser();

  try {
    const rows = parseRows(await apiGet("getCompositions"));
    if (!rows.length) {
      list.innerHTML = '<div class="empty">Каталог пока пуст.</div>';
      return;
    }

    list.innerHTML = rows
      .map((row) => {
        const id = row[0];
        const title = row[1] || "Композиция";
        const desc = row[2] || "Идея композиции для вдохновения";
        const imageUrl = findCompositionImage(row);
        const coverMarkup = imageUrl
          ? `<img class="composition-cover" src="${escapeHtml(imageUrl)}" alt="${escapeHtml(title)}" loading="lazy" referrerpolicy="no-referrer">`
          : '<div class="composition-cover"></div>';
        return `
          <div class="composition-card">
            ${coverMarkup}
            <h3>${escapeHtml(title)}</h3>
            <p class="muted">${escapeHtml(desc)}</p>
            <button class="btn primary" data-save="${escapeHtml(id)}">Сохранить</button>
          </div>
        `;
      })
      .join("");

    list.querySelectorAll("[data-save]").forEach((button) => {
      button.addEventListener("click", async () => {
        const compositionId = button.getAttribute("data-save");
        try {
          await apiPost({
            action: "addFavorite",
            user_email: user,
            composition_id: compositionId,
          });
          setAlert("catalogAlert", "Композиция добавлена в избранное.", "success");
        } catch (error) {
          setAlert("catalogAlert", "Не удалось сохранить композицию.");
        }
      });
    });
  } catch (_) {
    list.innerHTML = '<div class="empty">Не удалось загрузить каталог.</div>';
  }
}

async function initFavorites() {
  if (!requireAuth()) return;
  mountNav("favorites");

  const email = getCurrentUser();
  const list = document.getElementById("favoritesList");

  async function loadFavorites() {
    try {
      const favRows = parseRows(await apiGet("getFavorites")).filter((r) => r[1] === email);
      const compRows = parseRows(await apiGet("getCompositions"));
      const compositionMap = Object.fromEntries(compRows.map((c) => [c[0], c]));

      if (!favRows.length) {
        list.innerHTML = '<div class="empty">Вы пока ничего не сохранили.</div>';
        return;
      }

      list.innerHTML = favRows
        .map((f) => {
          const favId = f[0];
          const compId = f[2];
          const comp = compositionMap[compId] || [];
          const title = comp[1] || `Композиция #${compId}`;
          const desc = comp[2] || "Описание отсутствует";
          const imageUrl = findCompositionImage(comp);
          const coverMarkup = imageUrl
            ? `<img class="composition-cover" src="${escapeHtml(imageUrl)}" alt="${escapeHtml(title)}" loading="lazy" referrerpolicy="no-referrer">`
            : '<div class="composition-cover"></div>';
          return `
            <div class="composition-card">
              ${coverMarkup}
              <h3>${escapeHtml(title)}</h3>
              <p class="muted">${escapeHtml(desc)}</p>
              <button class="btn danger" data-remove="${escapeHtml(favId)}" data-comp="${escapeHtml(compId)}">Удалить</button>
            </div>
          `;
        })
        .join("");

      list.querySelectorAll("[data-remove]").forEach((button) => {
        button.addEventListener("click", async () => {
          const favId = button.getAttribute("data-remove");
          const compId = button.getAttribute("data-comp");
          try {
            await apiPost({ action: "removeFavorite", favorite_id: favId, composition_id: compId, user_email: email });
          } catch (_) {
            // Keep UI responsive even if removeFavorite is not implemented server-side.
          }
          button.closest(".composition-card")?.remove();
          if (!list.children.length) {
            list.innerHTML = '<div class="empty">Вы пока ничего не сохранили.</div>';
          }
        });
      });
    } catch (_) {
      list.innerHTML = '<div class="empty">Не удалось загрузить избранное.</div>';
    }
  }

  await loadFavorites();
}

function initProfile() {
  if (!requireAuth()) return;
  mountNav("profile");
  const email = getCurrentUser();
  const emailEl = document.getElementById("profileEmail");
  if (emailEl) emailEl.textContent = email;

  const logoutBtn = document.getElementById("logoutBtn");
  logoutBtn?.addEventListener("click", () => {
    clearCurrentUser();
    location.href = "index.html";
  });
}
