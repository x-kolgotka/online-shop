# Online Shop API

Интернет-магазин с Django REST API и многопейджевым frontend-клиентом в отдельном контейнере.

## Что умеет

- регистрация, JWT-авторизация, профиль пользователя;
- личный баланс пользователя и пополнение баланса;
- просмотр товаров для всех пользователей;
- создание, редактирование и удаление товаров только администратором;
- корзина пользователя: добавить товар, изменить количество, удалить, посмотреть;
- оформление заказа из корзины с проверкой остатков и баланса;
- списание баланса, списание склада, очистка корзины;
- логирование успешного заказа в консоль;
- OpenAPI/Swagger документация через drf-spectacular.
- отдельный frontend-контейнер с отдельными страницами для обзора, авторизации, каталога, корзины, баланса и заказов.

## Запуск через Docker Compose

```bash
docker compose up --build
```

После старта frontend доступен на `http://localhost:13000`.
Backend API доступен на `http://localhost:18000`.

PostgreSQL внутри Docker доступен приложению как `db:5432`, а на хост публикуется как `localhost:55432`, чтобы не конфликтовать с локальным Postgres.
Backend внутри Docker слушает `8000`, а на хост публикуется как `localhost:18000`, чтобы не конфликтовать с уже занятым `8000`.
Frontend-клиент публикуется на `localhost:13000`.

Документация API:

- Swagger UI: `http://localhost:18000/api/docs/`
- OpenAPI schema: `http://localhost:18000/api/schema/`

## Локальный запуск для разработки

```bash
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

## Тесты

```bash
python manage.py test
```

## Основные endpoint'ы

- `POST /api/auth/register/` — регистрация.
- `POST /api/auth/token/` — получение JWT access/refresh.
- `POST /api/auth/token/refresh/` — обновление access token.
- `GET/PATCH /api/profile/` — профиль текущего пользователя.
- `POST /api/profile/top-up/` — пополнение баланса.
- `GET /api/products/` — список товаров.
- `POST/PATCH/DELETE /api/products/{id}/` — управление товарами, только админ.
- `GET/POST/PATCH/DELETE /api/cart/` — корзина текущего пользователя.
- `GET /api/orders/` — заказы текущего пользователя.
- `POST /api/orders/checkout/` — создать заказ из корзины.

## Frontend

Frontend-клиент вынесен в отдельный контейнер `frontend` и разбит на отдельные страницы:

- `/index.html` — обзор кабинета и быстрые переходы;
- `/auth.html` — регистрация и вход;
- `/catalog.html` — каталог товаров;
- `/cart.html` — корзина и checkout;
- `/orders.html` — история заказов;
- `/profile.html` — профиль и пополнение баланса.

На страницах доступны основные действия:

- регистрировать пользователя;
- выполнять JWT-вход;
- показывать профиль и баланс;
- пополнять баланс;
- показывать каталог товаров;
- добавлять товары в корзину, менять количество и удалять;
- оформлять заказ;
- показывать список заказов.

## Пример сценария

```bash
curl -X POST http://localhost:18000/api/auth/register/ \
  -H "Content-Type: application/json" \
  -d '{"username":"buyer","password":"very-strong-pass"}'
```

```bash
curl -X POST http://localhost:18000/api/auth/token/ \
  -H "Content-Type: application/json" \
  -d '{"username":"buyer","password":"very-strong-pass"}'
```
