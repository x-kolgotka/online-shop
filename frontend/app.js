const state = {
  accessToken: localStorage.getItem("accessToken") || "",
  refreshToken: localStorage.getItem("refreshToken") || "",
  profile: null,
  products: [],
  cart: [],
  orders: [],
};

const page = document.body.dataset.page || "home";

function getElement(id) {
  return document.getElementById(id);
}

function setMessage(text, tone = "info") {
  const box = getElement("message-box");
  if (!box) {
    return;
  }
  box.textContent = text;
  box.className = `message-box ${tone}`;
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

function formatMoney(value) {
  return Number(value || 0).toFixed(2);
}

function highlightNavigation() {
  document.querySelectorAll("[data-nav]").forEach((link) => {
    if (link.dataset.nav === page) {
      link.classList.add("is-active");
    }
  });
}

function renderSessionChip() {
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
}

async function loadProfile() {
  if (!state.accessToken) {
    state.profile = null;
    renderSessionChip();
    return;
  }
  state.profile = await api("/api/profile/");
  renderSessionChip();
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

function attachCommonActions() {
  const checkApiButton = getElement("check-api-button");
  if (checkApiButton) {
    checkApiButton.addEventListener("click", async () => {
      try {
        await api("/api/schema/");
        const apiStatus = getElement("api-status");
        if (apiStatus) {
          apiStatus.textContent = "Доступно";
        }
        setMessage("Backend API отвечает.", "success");
      } catch (error) {
        const apiStatus = getElement("api-status");
        if (apiStatus) {
          apiStatus.textContent = "Ошибка";
        }
        setMessage(`API недоступно: ${error.message}`, "error");
      }
    });
  }

  const logoutButton = getElement("logout-button");
  if (logoutButton) {
    logoutButton.addEventListener("click", async () => {
      clearTokens();
      renderSessionChip();
      setMessage("Сессия очищена.", "info");
      if (page !== "auth") {
        await Promise.all([renderPageCart(), renderPageOrders(), renderPageProfile(), renderHomeStats()]);
      }
    });
  }
}

function renderHomeStats() {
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
    preview.innerHTML = state.products
      .slice(0, 3)
      .map(
        (product) => `
          <article class="preview-card">
            <span class="preview-stock">Остаток ${product.stock}</span>
            <h4>${product.title}</h4>
            <p>${product.description || "Описание не указано"}</p>
            <strong>${formatMoney(product.price)}</strong>
          </article>
        `,
      )
      .join("");
  }
}

function renderPageProducts() {
  const list = getElement("products-list");
  if (!list) {
    return;
  }
  if (!state.products.length) {
    list.className = "product-grid empty-state";
    list.textContent = "Товары не найдены.";
    return;
  }

  list.className = "product-grid";
  list.innerHTML = state.products
    .map(
      (product) => `
        <article class="product-card">
          <div class="card-topline">
            <span class="pill">В наличии ${product.stock}</span>
            <strong class="price-tag">${formatMoney(product.price)}</strong>
          </div>
          <h3>${product.title}</h3>
          <p>${product.description || "Описание не указано"}</p>
          <div class="action-row">
            <input type="number" min="1" max="${product.stock}" value="1" data-product-qty="${product.id}" />
            <button type="button" data-product-add="${product.id}">В корзину</button>
          </div>
        </article>
      `,
    )
    .join("");
}

function renderPageCart() {
  const list = getElement("cart-list");
  const totalNode = getElement("cart-total");
  if (!list || !totalNode) {
    return;
  }
  if (!state.accessToken) {
    list.className = "stack-list empty-state";
    list.textContent = "Сначала войдите в аккаунт, чтобы увидеть корзину.";
    totalNode.textContent = "0.00";
    return;
  }
  if (!state.cart.length) {
    list.className = "stack-list empty-state";
    list.textContent = "Корзина пуста.";
    totalNode.textContent = "0.00";
    return;
  }

  const total = state.cart.reduce((sum, item) => sum + Number(item.subtotal), 0);
  totalNode.textContent = formatMoney(total);
  list.className = "stack-list";
  list.innerHTML = state.cart
    .map(
      (item) => `
        <article class="line-card">
          <div>
            <h4>${item.product_detail.title}</h4>
            <p>${item.product_detail.description || "Описание не указано"}</p>
          </div>
          <div class="line-actions">
            <strong>${formatMoney(item.subtotal)}</strong>
            <input type="number" min="1" value="${item.quantity}" data-cart-qty="${item.id}" />
            <button type="button" data-cart-update="${item.id}">Обновить</button>
            <button type="button" class="danger-button" data-cart-delete="${item.id}">Удалить</button>
          </div>
        </article>
      `,
    )
    .join("");
}

function renderPageOrders() {
  const list = getElement("orders-list");
  if (!list) {
    return;
  }
  if (!state.accessToken) {
    list.className = "stack-list empty-state";
    list.textContent = "Войдите в аккаунт, чтобы увидеть историю заказов.";
    return;
  }
  if (!state.orders.length) {
    list.className = "stack-list empty-state";
    list.textContent = "Заказов пока нет.";
    return;
  }

  list.className = "stack-list";
  list.innerHTML = state.orders
    .map(
      (order) => `
        <article class="timeline-card">
          <div class="card-topline">
            <span class="pill">Заказ #${order.id}</span>
            <strong class="price-tag">${formatMoney(order.total)}</strong>
          </div>
          <h4>${new Date(order.created_at).toLocaleString("ru-RU")}</h4>
          <p>${order.items.map((item) => `${item.product_title} x${item.quantity}`).join(", ")}</p>
        </article>
      `,
    )
    .join("");
}

function renderPageProfile() {
  const username = getElement("profile-username");
  const email = getElement("profile-email");
  const balance = getElement("profile-balance");
  if (!username && !email && !balance) {
    return;
  }
  username.textContent = state.profile?.username || "Гость";
  if (email) {
    email.textContent = state.profile?.email || "Не указан";
  }
  if (balance) {
    balance.textContent = formatMoney(state.profile?.balance);
  }
}

function attachAuthHandlers() {
  const registerForm = getElement("register-form");
  if (registerForm) {
    registerForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const payload = Object.fromEntries(new FormData(registerForm).entries());
      try {
        await api("/api/auth/register/", { method: "POST", body: JSON.stringify(payload) });
        registerForm.reset();
        setMessage("Пользователь создан. Можно входить.", "success");
      } catch (error) {
        setMessage(`Ошибка регистрации: ${error.message}`, "error");
      }
    });
  }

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
        setMessage("Вход выполнен. Теперь можно переходить в каталог и корзину.", "success");
      } catch (error) {
        setMessage(`Ошибка входа: ${error.message}`, "error");
      }
    });
  }
}

function attachProfileHandlers() {
  const topupForm = getElement("topup-form");
  if (!topupForm) {
    return;
  }
  topupForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const payload = Object.fromEntries(new FormData(topupForm).entries());
    try {
      state.profile = await api("/api/profile/top-up/", { method: "POST", body: JSON.stringify(payload) });
      renderSessionChip();
      renderPageProfile();
      renderHomeStats();
      topupForm.reset();
      setMessage("Баланс пополнен.", "success");
    } catch (error) {
      setMessage(`Ошибка пополнения: ${error.message}`, "error");
    }
  });
}

function attachCartAndCatalogHandlers() {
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
        renderPageCart();
        renderHomeStats();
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
        renderPageCart();
        renderHomeStats();
        setMessage("Количество обновлено.", "success");
      }

      if (deleteButton) {
        const itemId = deleteButton.dataset.cartDelete;
        await api(`/api/cart/${itemId}/`, { method: "DELETE" });
        await loadCart();
        renderPageCart();
        renderHomeStats();
        setMessage("Товар удалён из корзины.", "success");
      }

      if (checkoutButton) {
        await api("/api/orders/checkout/", { method: "POST" });
        await Promise.all([loadCart(), loadOrders(), loadProfile()]);
        renderPageCart();
        renderPageOrders();
        renderPageProfile();
        renderHomeStats();
        setMessage("Заказ оформлен.", "success");
      }
    } catch (error) {
      setMessage(`Ошибка действия: ${error.message}`, "error");
    }
  });
}

async function bootstrap() {
  highlightNavigation();
  attachCommonActions();
  attachAuthHandlers();
  attachProfileHandlers();
  attachCartAndCatalogHandlers();

  try {
    await loadProducts();
    await Promise.all([loadProfile(), loadCart(), loadOrders()]);
    renderPageProducts();
    renderPageCart();
    renderPageOrders();
    renderPageProfile();
    renderHomeStats();
    const apiStatus = getElement("api-status");
    if (apiStatus) {
      apiStatus.textContent = "Готово";
    }
  } catch (error) {
    const apiStatus = getElement("api-status");
    if (apiStatus) {
      apiStatus.textContent = "Ошибка";
    }
    setMessage(`Ошибка инициализации: ${error.message}`, "error");
  }
}

bootstrap();
