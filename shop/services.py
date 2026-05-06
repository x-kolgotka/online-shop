import logging

from django.db import transaction
from rest_framework.exceptions import ValidationError

from shop.models import CartItem, Order, OrderItem, Product


logger = logging.getLogger("shop.orders")


@transaction.atomic
def create_order_from_cart(user):
    locked_user = user.__class__.objects.select_for_update().get(pk=user.pk)
    cart_items = list(
        CartItem.objects.select_for_update()
        .filter(user=locked_user)
        .select_related("product")
        .order_by("id")
    )
    if not cart_items:
        raise ValidationError("Корзина пуста.")

    product_ids = [item.product_id for item in cart_items]
    products = {
        product.id: product
        for product in Product.objects.select_for_update().filter(id__in=product_ids)
    }

    total = sum(products[item.product_id].price * item.quantity for item in cart_items)
    if locked_user.balance < total:
        raise ValidationError("Недостаточно средств на балансе.")

    for item in cart_items:
        product = products[item.product_id]
        if item.quantity > product.stock:
            raise ValidationError(f"Недостаточно товара '{product.title}' на складе.")

    order = Order.objects.create(user=locked_user, total=total)
    order_items = []
    for item in cart_items:
        product = products[item.product_id]
        order_items.append(
            OrderItem(
                order=order,
                product=product,
                product_title=product.title,
                price=product.price,
                quantity=item.quantity,
            )
        )
        product.stock -= item.quantity
        product.save(update_fields=["stock"])

    OrderItem.objects.bulk_create(order_items)
    locked_user.balance -= total
    locked_user.save(update_fields=["balance"])
    CartItem.objects.filter(user=locked_user).delete()

    logger.info("Order %s created for user %s with total %s", order.id, locked_user.id, total)
    return order
