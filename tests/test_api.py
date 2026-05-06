from decimal import Decimal
from pathlib import Path

from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from shop.models import CartItem, Order, Product


User = get_user_model()
BASE_DIR = Path(__file__).resolve().parent.parent


class ApiTestCase(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(username="buyer", password="strong-pass")
        self.admin = User.objects.create_user(username="admin", password="strong-pass", is_staff=True)
        self.product = Product.objects.create(
            title="Keyboard",
            description="Mechanical keyboard",
            price=Decimal("100.00"),
            stock=5,
        )

    def auth(self, user):
        self.client.force_authenticate(user=user)


class AuthProfileTests(ApiTestCase):
    def test_root_redirects_to_api_docs(self):
        response = self.client.get("/")

        self.assertEqual(response.status_code, status.HTTP_302_FOUND)
        self.assertEqual(response.headers["Location"], "/api/docs/")

    def test_user_can_receive_jwt_pair(self):
        response = self.client.post(
            "/api/auth/token/",
            {"username": "buyer", "password": "strong-pass"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("access", response.data)
        self.assertIn("refresh", response.data)

    def test_user_can_register_and_top_up_balance(self):
        response = self.client.post(
            "/api/auth/register/",
            {"username": "newbie", "email": "new@example.com", "password": "very-strong-pass"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(username="newbie")
        self.auth(user)

        response = self.client.post("/api/profile/top-up/", {"amount": "250.50"}, format="json")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        user.refresh_from_db()
        self.assertEqual(user.balance, Decimal("250.50"))

    def test_profile_returns_staff_flag(self):
        self.auth(self.admin)

        response = self.client.get("/api/profile/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data["is_staff"])


class FrontendProjectTests(TestCase):
    def test_frontend_files_exist(self):
        for path in (
            "frontend/index.html",
            "frontend/auth.html",
            "frontend/catalog.html",
            "frontend/cart.html",
            "frontend/orders.html",
            "frontend/profile.html",
            "frontend/app.js",
            "frontend/styles.css",
        ):
            self.assertTrue((BASE_DIR / path).exists(), msg=f"Missing {path}")

    def test_frontend_home_links_to_feature_pages(self):
        index_content = (BASE_DIR / "frontend" / "index.html").read_text()

        self.assertIn('href="/auth.html"', index_content)
        self.assertIn('href="/catalog.html"', index_content)
        self.assertIn('href="/cart.html"', index_content)
        self.assertIn('href="/orders.html"', index_content)
        self.assertIn('href="/profile.html"', index_content)

    def test_homepage_contains_marketplace_sections(self):
        index_content = (BASE_DIR / "frontend" / "index.html").read_text()

        self.assertIn("topbar", index_content)
        self.assertIn("search-form", index_content)
        self.assertIn("page-title", index_content)
        self.assertIn("home-products-preview", index_content)

    def test_auth_page_contains_modal_layout(self):
        auth_content = (BASE_DIR / "frontend" / "auth.html").read_text()

        self.assertIn("auth-layout", auth_content)
        self.assertIn("auth-card", auth_content)
        self.assertIn('id="login-form"', auth_content)
        self.assertIn('id="register-form"', auth_content)

    def test_catalog_contains_product_create_menu(self):
        catalog_content = (BASE_DIR / "frontend" / "catalog.html").read_text()

        self.assertIn("catalog-admin-panel", catalog_content)
        self.assertIn('id="product-create-form"', catalog_content)
        self.assertIn('id="product-create-toggle"', catalog_content)

    def test_frontend_uses_versioned_assets(self):
        for path in (
            "frontend/index.html",
            "frontend/auth.html",
            "frontend/catalog.html",
            "frontend/cart.html",
            "frontend/orders.html",
            "frontend/profile.html",
        ):
            content = (BASE_DIR / path).read_text()
            self.assertIn("/styles.css?v=20260506g", content)
            self.assertIn("/app.js?v=20260506g", content)
            self.assertIn("bootstrap", content.lower())

    def test_docker_compose_has_separate_frontend_service(self):
        compose_content = (BASE_DIR / "docker-compose.yml").read_text()

        self.assertIn("frontend:", compose_content)
        self.assertIn("backend:", compose_content)
        self.assertIn("nginx:alpine", compose_content)


class ProductTests(ApiTestCase):
    def test_anyone_can_list_products(self):
        response = self.client.get("/api/products/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["results"][0]["title"], "Keyboard")

    def test_guest_cannot_create_product(self):
        response = self.client.post(
            "/api/products/",
            {"title": "Mouse", "description": "", "price": "40.00", "stock": 10},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_authenticated_user_can_create_product(self):
        self.auth(self.user)
        response = self.client.post(
            "/api/products/",
            {"title": "Mouse", "description": "", "price": "40.00", "stock": 10},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)


class CartTests(ApiTestCase):
    def test_user_sees_only_own_cart(self):
        other_user = User.objects.create_user(username="other", password="strong-pass")
        CartItem.objects.create(user=other_user, product=self.product, quantity=1)

        self.auth(self.user)
        response = self.client.get("/api/cart/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 0)

    def test_user_can_manage_own_cart(self):
        self.auth(self.user)
        response = self.client.post(
            "/api/cart/",
            {"product": self.product.id, "quantity": 2},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        item_id = response.data["id"]
        response = self.client.patch(f"/api/cart/{item_id}/", {"quantity": 3}, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["quantity"], 3)

        response = self.client.get("/api/cart/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["results"][0]["subtotal"], "300.00")

        response = self.client.delete(f"/api/cart/{item_id}/")
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(CartItem.objects.filter(user=self.user).exists())


class CheckoutTests(ApiTestCase):
    def test_checkout_checks_stock_before_charging(self):
        self.user.balance = Decimal("1000.00")
        self.user.save(update_fields=["balance"])
        CartItem.objects.create(user=self.user, product=self.product, quantity=5)
        self.product.stock = 2
        self.product.save(update_fields=["stock"])
        self.auth(self.user)

        response = self.client.post("/api/orders/checkout/")

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("Недостаточно товара", str(response.data))
        self.user.refresh_from_db()
        self.product.refresh_from_db()
        self.assertEqual(self.user.balance, Decimal("1000.00"))
        self.assertEqual(self.product.stock, 2)
        self.assertTrue(CartItem.objects.filter(user=self.user).exists())

    def test_checkout_checks_balance(self):
        self.auth(self.user)
        self.client.post("/api/cart/", {"product": self.product.id, "quantity": 2}, format="json")

        response = self.client.post("/api/orders/checkout/")

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("Недостаточно средств", str(response.data))

    def test_checkout_creates_order_and_updates_inventory(self):
        self.user.balance = Decimal("250.00")
        self.user.save(update_fields=["balance"])
        self.auth(self.user)
        self.client.post("/api/cart/", {"product": self.product.id, "quantity": 2}, format="json")

        response = self.client.post("/api/orders/checkout/")

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.user.refresh_from_db()
        self.product.refresh_from_db()
        self.assertEqual(self.user.balance, Decimal("50.00"))
        self.assertEqual(self.product.stock, 3)
        self.assertFalse(CartItem.objects.filter(user=self.user).exists())
        order = Order.objects.get(user=self.user)
        self.assertEqual(order.total, Decimal("200.00"))
        self.assertEqual(order.items.count(), 1)
