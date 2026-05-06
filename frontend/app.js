const state = {
  accessToken: localStorage.getItem("accessToken") || "",
  refreshToken: localStorage.getItem("refreshToken") || "",
  profile: null,
  products: [],
  cart: [],
  orders: [],
};

const elements = {
  apiStatus: document.getElementById("api-status"),
  messageBox: document.getElementById("message-box"),
  profileUsername: document.getElementById("profile-username"),
  profileBalance: document.getElementById("profile-balance"),
  productsList: document.getElementById("products-list"),
  cartList: document.getElementById("cart-list"),
  cartTotal: document.getElementById("cart-total"),
  ordersList: document.getElementById("orders-list"),
  registerForm: document.getElementById("register-form"),
  loginForm: document.getElementById("login-form"),
  logoutButton: document.getElementById("logout-button"),
  topupForm: document.getElementById("topup-form"),
  checkoutButton: document.getElementById("checkout-button"),
  checkApiButton: document.getElementById("check-api-button"),
};

function setMessage(text, tone = "info") {
  elements.messageBox.textContent = text;
  elements.messageBox.className = `message-box ${tone}`;
}

function persistTokens() {
  localStorage.setItem("accessToken", state.accessToken);
  localStorage.setItem("refreshToken", state.refreshToken);
}

function clearTokens() {
  state.accessToken = "";
  state.refreshToken = "";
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
    const details = typeof data === "object" ? JSON.stringify(data) : String(data);
    throw new Error(details || "Request failed");
  }
  return data;
}

function formatMoney(value) {
  return Number(value || 0).toFixed(2);
}

function renderProfile() {
  elements.profileUsername.textContent = state.profile?.username || "Гость";
  elements.profileBalance.textContent = formatMoney(state.profile?.balance);
}

function renderOrders() {
  if (!state.orders.length) {
    elements.ordersList.className = "list empty-state";
    elements.ordersList.textContent = "Заказов пока нет.";
    return;
  }

  elements.ordersList.className = "list";
  elements.ordersList.innerHTML = state.orders
    .map(
      (order) => `
        <article class="order-row">
          <div class="row-header">
            <div>
              <h4>Заказ #${order.id}</h4>
              <p class="row-copy">${new Date(order.created_at).toLocaleString("ru-RU")}</p>
            </div>
            <span class="price-tag">${formatMoney(order.total)}</span>
          </div>
          <div class="row-copy">${order.items.map((item) => `${item.product_title} x${item.quantity}`).join(", ")}</div>
        </article>
      `,
    )
    .join("");
}

function renderCart() {
  if (!state.cart.length) {
    elements.cartList.className = "list empty-state";
    elements.cartList.textContent = "Корзина пуста.";
    elements.cartTotal.textContent = "0.00";
    return;
  }

  const total = state.cart.reduce((sum, item) => sum + Number(item.subtotal), 0);
  elements.cartTotal.textContent = formatMoney(total);
  elements.cartList.className = "list";
  elements.cartList.innerHTML = state.cart
    .map(
      (item) => `
        <article class="cart-row">
          <div class="row-header">
            <div>
              <h4>${item.product_detail.title}</h4>
              <p class="row-copy">${item.product_detail.description || "Описание не указано"}</p>
            </div>
            <span class="price-tag">${formatMoney(item.subtotal)}</span>
          </div>
          <div class="row-actions">
            <input type="number" min="1" value="${item.quantity}" data-cart-qty="${item.id}" />
            <button data-cart-update="${item.id}">Обновить</button>
            <button class="danger-button" data-cart-delete="${item.id}">Удалить</button>
          </div>
        </article>
      `,
    )
    .join("");
}

function renderProducts() {
  if (!state.products.length) {
    elements.productsList.className = "catalog-list empty-state";
    elements.productsList.textContent = "Товары не найдены.";
    return;
  }

  elements.productsList.className = "catalog-list";
  elements.productsList.innerHTML = state.products
    .map(
      (product) => `
        <article class="product-row">
          <div class="row-header">
            <div>
              <h3>${product.title}</h3>
              <p class="row-copy">${product.description || "Описание не указано"}</p>
            </div>
            <span class="price-tag">${formatMoney(product.price)}</span>
          </div>
          <div class="row-actions">
            <span>На складе: ${product.stock}</span>
            <input type="number" min="1" max="${product.stock}" value="1" data-product-qty="${product.id}" />
            <button data-product-add="${product.id}">В корзину</button>
          </div>
        </article>
      `,
    )
    .join("");
}

async function loadProducts() {
  const data = await api("/api/products/");
  state.products = data.results || data;
  renderProducts();
}

async function loadProfile() {
  if (!state.accessToken) {
    state.profile = null;
    renderProfile();
    return;
  }
  state.profile = await api("/api/profile/");
  renderProfile();
}

async function loadCart() {
  if (!state.accessToken) {
    state.cart = [];
    renderCart();
    return;
  }
  const data = await api("/api/cart/");
  state.cart = data.results || data;
  renderCart();
}

async function loadOrders() {
  if (!state.accessToken) {
    state.orders = [];
    renderOrders();
    return;
  }
  const data = await api("/api/orders/");
  state.orders = data.results || data;
  renderOrders();
}

async function refreshAuthenticatedState() {
  await Promise.all([loadProfile(), loadCart(), loadOrders()]);
}

elements.registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(event.currentTarget);
  const payload = Object.fromEntries(formData.entries());
  try {
    await api("/api/auth/register/", { method: "POST", body: JSON.stringify(payload) });
    setMessage("Пользователь создан. Теперь можно войти.", "success");
    event.currentTarget.reset();
  } catch (error) {
    setMessage(`Ошибка регистрации: ${error.message}`, "error");
  }
});

elements.loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(event.currentTarget);
  const payload = Object.fromEntries(formData.entries());
  try {
    const data = await api("/api/auth/token/", { method: "POST", body: JSON.stringify(payload) });
    state.accessToken = data.access;
    state.refreshToken = data.refresh;
    persistTokens();
    await refreshAuthenticatedState();
    setMessage("Вход выполнен.", "success");
  } catch (error) {
    setMessage(`Ошибка входа: ${error.message}`, "error");
  }
});

elements.logoutButton.addEventListener("click", async () => {
  clearTokens();
  await refreshAuthenticatedState();
  setMessage("Сессия очищена.", "info");
});

elements.topupForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(event.currentTarget);
  const payload = Object.fromEntries(formData.entries());
  try {
    state.profile = await api("/api/profile/top-up/", { method: "POST", body: JSON.stringify(payload) });
    renderProfile();
    setMessage("Баланс пополнен.", "success");
    event.currentTarget.reset();
  } catch (error) {
    setMessage(`Ошибка пополнения: ${error.message}`, "error");
  }
});

elements.checkoutButton.addEventListener("click", async () => {
  try {
    await api("/api/orders/checkout/", { method: "POST" });
    await refreshAuthenticatedState();
    setMessage("Заказ оформлен.", "success");
  } catch (error) {
    setMessage(`Ошибка оформления заказа: ${error.message}`, "error");
  }
});

elements.checkApiButton.addEventListener("click", async () => {
  try {
    await api("/api/schema/");
    elements.apiStatus.textContent = "Доступно";
    setMessage("Backend API отвечает.", "success");
  } catch (error) {
    elements.apiStatus.textContent = "Ошибка";
    setMessage(`API недоступно: ${error.message}`, "error");
  }
});

document.addEventListener("click", async (event) => {
  const addButton = event.target.closest("[data-product-add]");
  const updateButton = event.target.closest("[data-cart-update]");
  const deleteButton = event.target.closest("[data-cart-delete]");

  try {
    if (addButton) {
      const productId = addButton.dataset.productAdd;
      const qtyInput = document.querySelector(`[data-product-qty="${productId}"]`);
      await api("/api/cart/", {
        method: "POST",
        body: JSON.stringify({ product: Number(productId), quantity: Number(qtyInput.value || 1) }),
      });
      await loadCart();
      setMessage("Товар добавлен в корзину.", "success");
    }

    if (updateButton) {
      const itemId = updateButton.dataset.cartUpdate;
      const qtyInput = document.querySelector(`[data-cart-qty="${itemId}"]`);
      await api(`/api/cart/${itemId}/`, {
        method: "PATCH",
        body: JSON.stringify({ quantity: Number(qtyInput.value || 1) }),
      });
      await loadCart();
      setMessage("Количество обновлено.", "success");
    }

    if (deleteButton) {
      const itemId = deleteButton.dataset.cartDelete;
      await api(`/api/cart/${itemId}/`, { method: "DELETE" });
      await loadCart();
      setMessage("Товар удалён из корзины.", "success");
    }
  } catch (error) {
    setMessage(`Ошибка действия с корзиной: ${error.message}`, "error");
  }
});

async function bootstrap() {
  try {
    await loadProducts();
    await refreshAuthenticatedState();
    elements.apiStatus.textContent = "Готово";
  } catch (error) {
    elements.apiStatus.textContent = "Ошибка";
    setMessage(`Ошибка инициализации: ${error.message}`, "error");
  }
}

bootstrap();
