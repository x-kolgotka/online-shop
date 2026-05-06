from django.contrib import admin

from shop.models import CartItem, Order, OrderItem, Product


admin.site.register(Product)
admin.site.register(CartItem)
admin.site.register(Order)
admin.site.register(OrderItem)
