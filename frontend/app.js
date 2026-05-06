const state = {
  accessToken: localStorage.getItem("accessToken") || "",
  refreshToken: localStorage.getItem("refreshToken") || "",
  profile: null,
  products: [],
  cart: [],
  orders: [],
};

function getElement(id) {
  return document.getElementById(id);
}

function setMessage(text, tone = "info") {
  const box = getElement("message-box");
  if (!box) {
    return;
  }
  box.className = `message-box alert border-0 shadow-sm mb-0 ${tone === "error" ? "alert-danger" : tone === "success" ? "alert-success" : "alert-primary"}`;
  box.textContent = text;
}

function persistTokens() {
  localStorage.setItem("accessToken", state.accessToken);
  localStorage.setItem("refreshToken", state.refreshToken);
}

function clearTokens() {
  state.accessToken = "";
  state.refreshToken = "";
  state.profile = null;
  localStorage.removeItem("accessToken");
  localStorage.removeItem("refreshToken");
}

function formatMoney(value) {
  return Number(value || 0).toFixed(2);
}

function currentQuery() {
  return new URLSearchParams(window.location.search).get("q")?.trim().toLowerCase() || "";
}

async function api(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (state.accessToken) {
    headers.Authorization = `Bearer ${state.accessToken}`;
  }

  const response = await fetch(path, { ...options, headers });
  if (response.status === 204) {
    return null;
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(typeof data === "object" ? JSON.stringify(data) : String(data));
  }
  return data;
}

function syncHeaderSession() {
  const username = state.profile?.username || "Гость";
  const balance = formatMoney(state.profile?.balance);
  const usernameNode = getElement("nav-username");
  const balanceNode = getElement("nav-balance");
  if (usernameNode) {
    usernameNode.textContent = username;
  }
  if (balanceNode) {
    balanceNode.textContent = balance;
  }
  renderAdminPanel();
}

async function loadProfile() {
  if (!state.accessToken) {
    state.profile = null;
    syncHeaderSession();
    return;
  }
  state.profile = await api("/api/profile/");
  syncHeaderSession();
}

async function loadProducts() {
  const data = await api("/api/products/");
  state.products = data.results || data;
}

async function loadCart() {
  if (!state.accessToken) {
    state.cart = [];
    return;
  }
  const data = await api("/api/cart/");
  state.cart = data.results || data;
}

async function loadOrders() {
  if (!state.accessToken) {
    state.orders = [];
    return;
  }
  const data = await api("/api/orders/");
  state.orders = data.results || data;
}

function visibleProducts() {
  const q = currentQuery();
  if (!q) {
    return state.products;
  }
  return state.products.filter((product) => `${product.title} ${product.description || ""}`.toLowerCase().includes(q));
}

function productCard(product, compact = false) {
  return `
    <div class="${compact ? "col-12 col-md-6 col-xl-3" : "col"}">
      <article class="card product-card h-100 border-0 shadow-sm rounded-4 overflow-hidden">
        <div class="product-art product-art--${(product.id % 4) + 1}"></div>
        <div class="card-body d-grid gap-3">
          <div class="d-flex justify-content-between align-items-center gap-2 flex-wrap">
            <span class="badge rounded-pill text-bg-danger">-${Math.min(80, 12 + product.stock * 4)}%</span>
            <span class="badge rounded-pill text-bg-success">В наличии ${product.stock}</span>
          </div>
          <div class="d-flex align-items-center gap-2 flex-wrap">
            <strong class="fs-4 text-primary">${formatMoney(product.price)} ₽</strong>
            <span class="text-body-secondary text-decoration-line-through fw-semibold">${formatMoney(product.price * 1.5)} ₽</span>
          </div>
          <div>
            <h3 class="h4 fw-bold mb-2">${product.title}</h3>
            <p class="text-body-secondary mb-0">${product.description || "Описание не указано"}</p>
          </div>
          ${
            compact
              ? '<a href="/catalog.html" class="btn btn-outline-primary rounded-pill">Смотреть товар</a>'
              : `<div class="d-grid gap-2 mt-auto">
                  <input type="number" min="1" max="${product.stock}" value="1" class="form-control rounded-4" data-product-qty="${product.id}" />
                  <button type="button" class="btn btn-primary rounded-pill" data-product-add="${product.id}">В корзину</button>
                </div>`
          }
        </div>
      </article>
    </div>
  `;
}

function renderHome() {
  const balance = getElement("home-balance");
  const cartCount = getElement("home-cart-count");
  const orderCount = getElement("home-order-count");
  const preview = getElement("home-products-preview");
  if (balance) {
    balance.textContent = formatMoney(state.profile?.balance);
  }
  if (cartCount) {
    cartCount.textContent = String(state.cart.length);
  }
  if (orderCount) {
    orderCount.textContent = String(state.orders.length);
  }
  if (preview) {
    preview.innerHTML = visibleProducts().slice(0, 4).map((product) => productCard(product, true)).join("");
  }
}

function renderCatalog() {
  const list = getElement("products-list");
  if (!list) {
    return;
  }
  const products = visibleProducts();
  if (!products.length) {
    list.className = "alert alert-light border rounded-4";
    list.textContent = "Ничего не найдено. Попробуйте другой запрос.";
    return;
  }
  list.className = "row row-cols-1 row-cols-md-2 row-cols-xl-4 g-3";
  list.innerHTML = products.map((product) => productCard(product, false)).join("");
}

function renderAdminPanel() {
  const toggle = getElement("product-create-toggle");
  const panel = getElement("catalog-admin-panel");
  if (!toggle || !panel) {
    return;
  }

  if (state.profile) {
    toggle.classList.remove("d-none");
  } else {
    toggle.classList.add("d-none");
    panel.classList.add("d-none");
  }
}

function renderCart() {
  const list = getElement("cart-list");
  const totalNode = getElement("cart-total");
  if (!list || !totalNode) {
    return;
  }
  if (!state.accessToken) {
    list.className = "alert alert-light border rounded-4";
    list.textContent = "Сначала войдите в аккаунт, чтобы увидеть корзину.";
    totalNode.textContent = "0.00";
    return;
  }
  if (!state.cart.length) {
    list.className = "alert alert-light border rounded-4";
    list.textContent = "Корзина пока пустая.";
    totalNode.textContent = "0.00";
    return;
  }

  const total = state.cart.reduce((sum, item) => sum + Number(item.subtotal), 0);
  totalNode.textContent = `${formatMoney(total)} ₽`;
  list.className = "d-grid gap-3";
  list.innerHTML = state.cart
    .map(
      (item) => `
        <article class="card border-0 shadow-sm rounded-4">
          <div class="card-body d-grid d-lg-flex gap-3 align-items-center">
            <div class="cart-item-art product-art product-art--${((item.product + item.quantity) % 4) + 1} flex-shrink-0"></div>
            <div class="flex-grow-1">
              <h3 class="h4 fw-bold mb-2">${item.product_detail.title}</h3>
              <p class="text-body-secondary mb-3">${item.product_detail.description || "Описание не указано"}</p>
              <div class="d-flex flex-wrap gap-3 align-items-center">
                <strong class="fs-4 text-primary">${formatMoney(item.subtotal)} ₽</strong>
                <span class="text-body-secondary">${formatMoney(item.product_detail.price)} ₽ за штуку</span>
              </div>
            </div>
            <div class="d-grid gap-2 cart-actions">
              <input type="number" min="1" value="${item.quantity}" class="form-control rounded-4" data-cart-qty="${item.id}" />
              <button type="button" class="btn btn-outline-primary rounded-pill" data-cart-update="${item.id}">Обновить</button>
              <button type="button" class="btn btn-outline-danger rounded-pill" data-cart-delete="${item.id}">Удалить</button>
            </div>
          </div>
        </article>
      `,
    )
    .join("");
}

function renderOrders() {
  const list = getElement("orders-list");
  if (!list) {
    return;
  }
  if (!state.accessToken) {
    list.className = "alert alert-light border rounded-4";
    list.textContent = "Войдите в аккаунт, чтобы увидеть историю заказов.";
    return;
  }
  if (!state.orders.length) {
    list.className = "alert alert-light border rounded-4";
    list.textContent = "Заказов пока нет.";
    return;
  }

  list.className = "d-grid gap-3";
  list.innerHTML = state.orders
    .map(
      (order) => `
        <article class="card border-0 shadow-sm rounded-4">
          <div class="card-body">
            <div class="d-flex flex-column flex-md-row justify-content-between gap-3 mb-3">
              <div>
                <p class="section-label text-uppercase fw-bold small mb-2">Заказ #${order.id}</p>
                <h3 class="h4 fw-bold mb-0">${new Date(order.created_at).toLocaleString("ru-RU")}</h3>
              </div>
              <strong class="fs-3 text-primary">${formatMoney(order.total)} ₽</strong>
            </div>
            <p class="text-body-secondary mb-0">${order.items.map((item) => `${item.product_title} x${item.quantity}`).join(", ")}</p>
          </div>
        </article>
      `,
    )
    .join("");
}

function renderProfile() {
  const username = getElement("profile-username");
  const email = getElement("profile-email");
  const balance = getElement("profile-balance");
  if (username) {
    username.textContent = state.profile?.username || "Гость";
  }
  if (email) {
    email.textContent = state.profile?.email || "Не указан";
  }
  if (balance) {
    balance.textContent = `${formatMoney(state.profile?.balance)} ₽`;
  }
}

function attachSearch() {
  const form = getElement("search-form");
  const input = getElement("search-input");
  if (input && currentQuery()) {
    input.value = new URLSearchParams(window.location.search).get("q") || "";
  }
  if (form) {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const q = input?.value.trim() || "";
      const url = new URL("/catalog.html", window.location.origin);
      if (q) {
        url.searchParams.set("q", q);
      }
      window.location.href = `${url.pathname}${url.search}`;
    });
  }
}

function attachCommonButtons() {
  const apiButton = getElement("check-api-button");
  if (apiButton) {
    apiButton.addEventListener("click", async () => {
      try {
        await api("/api/schema/");
        const status = getElement("api-status");
        if (status) {
          status.textContent = "Готово";
        }
        setMessage("Backend API отвечает.", "success");
      } catch (error) {
        const status = getElement("api-status");
        if (status) {
          status.textContent = "Ошибка";
        }
        setMessage(`API недоступно: ${error.message}`, "error");
      }
    });
  }

  const logoutButton = getElement("logout-button");
  if (logoutButton) {
    logoutButton.addEventListener("click", () => {
      clearTokens();
      syncHeaderSession();
      renderHome();
      renderCart();
      renderOrders();
      renderProfile();
      setMessage("Сессия очищена.", "info");
    });
  }
}

function attachAuthForms() {
  const loginForm = getElement("login-form");
  if (loginForm) {
    loginForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const payload = Object.fromEntries(new FormData(loginForm).entries());
      try {
        const data = await api("/api/auth/token/", { method: "POST", body: JSON.stringify(payload) });
        state.accessToken = data.access;
        state.refreshToken = data.refresh;
        persistTokens();
        await loadProfile();
        setMessage("Вход выполнен. Переходим в каталог.", "success");
        window.location.href = "/catalog.html";
      } catch (error) {
        setMessage(`Ошибка входа: ${error.message}`, "error");
      }
    });
  }

  const registerForm = getElement("register-form");
  if (registerForm) {
    registerForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const payload = Object.fromEntries(new FormData(registerForm).entries());
      try {
        await api("/api/auth/register/", { method: "POST", body: JSON.stringify(payload) });
        registerForm.reset();
        setMessage("Аккаунт создан. Теперь можно войти.", "success");
      } catch (error) {
        setMessage(`Ошибка регистрации: ${error.message}`, "error");
      }
    });
  }
}

function attachTopup() {
  const topupForm = getElement("topup-form");
  if (!topupForm) {
    return;
  }
  topupForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const payload = Object.fromEntries(new FormData(topupForm).entries());
    try {
      state.profile = await api("/api/profile/top-up/", { method: "POST", body: JSON.stringify(payload) });
      renderProfile();
      syncHeaderSession();
      renderHome();
      topupForm.reset();
      setMessage("Баланс пополнен.", "success");
    } catch (error) {
      setMessage(`Ошибка пополнения: ${error.message}`, "error");
    }
  });
}

function attachStoreActions() {
  document.addEventListener("click", async (event) => {
    const addButton = event.target.closest("[data-product-add]");
    const updateButton = event.target.closest("[data-cart-update]");
    const deleteButton = event.target.closest("[data-cart-delete]");
    const checkoutButton = event.target.closest("#checkout-button");

    try {
      if (addButton) {
        const productId = addButton.dataset.productAdd;
        const qty = document.querySelector(`[data-product-qty="${productId}"]`)?.value || 1;
        await api("/api/cart/", {
          method: "POST",
          body: JSON.stringify({ product: Number(productId), quantity: Number(qty) }),
        });
        await loadCart();
        renderCart();
        renderHome();
        setMessage("Товар добавлен в корзину.", "success");
      }

      if (updateButton) {
        const itemId = updateButton.dataset.cartUpdate;
        const qty = document.querySelector(`[data-cart-qty="${itemId}"]`)?.value || 1;
        await api(`/api/cart/${itemId}/`, {
          method: "PATCH",
          body: JSON.stringify({ quantity: Number(qty) }),
        });
        await loadCart();
        renderCart();
        renderHome();
        setMessage("Количество обновлено.", "success");
      }

      if (deleteButton) {
        const itemId = deleteButton.dataset.cartDelete;
        await api(`/api/cart/${itemId}/`, { method: "DELETE" });
        await loadCart();
        renderCart();
        renderHome();
        setMessage("Товар удалён из корзины.", "success");
      }

      if (checkoutButton) {
        await api("/api/orders/checkout/", { method: "POST" });
        await Promise.all([loadCart(), loadOrders(), loadProfile()]);
        renderCart();
        renderOrders();
        renderProfile();
        renderHome();
        setMessage("Заказ оформлен.", "success");
      }
    } catch (error) {
      setMessage(`Ошибка действия: ${error.message}`, "error");
    }
  });
}

function attachProductCreate() {
  const toggle = getElement("product-create-toggle");
  const form = getElement("product-create-form");
  const panel = getElement("catalog-admin-panel");

  if (toggle && panel) {
    toggle.addEventListener("click", () => {
      if (!state.profile) {
        return;
      }
      panel.classList.toggle("d-none");
    });
  }

  if (!form) {
    return;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!state.profile) {
      setMessage("Сначала войдите в аккаунт.", "error");
      return;
    }

    const payload = Object.fromEntries(new FormData(form).entries());
    payload.price = Number(payload.price);
    payload.stock = Number(payload.stock);

    try {
      await api("/api/products/", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      form.reset();
      if (panel) {
        panel.classList.add("d-none");
      }
      await loadProducts();
      renderCatalog();
      renderHome();
      setMessage("Товар добавлен.", "success");
    } catch (error) {
      setMessage(`Ошибка добавления: ${error.message}`, "error");
    }
  });
}

async function bootstrap() {
  attachSearch();
  attachCommonButtons();
  attachAuthForms();
  attachTopup();
  attachStoreActions();
  attachProductCreate();

  try {
    await loadProducts();
    await Promise.all([loadProfile(), loadCart(), loadOrders()]);
    renderHome();
    renderCatalog();
    renderCart();
    renderOrders();
    renderProfile();
    const status = getElement("api-status");
    if (status) {
      status.textContent = "Готово";
    }
  } catch (error) {
    const status = getElement("api-status");
    if (status) {
      status.textContent = "Ошибка";
    }
    setMessage(`Ошибка инициализации: ${error.message}`, "error");
  }
}

bootstrap();
