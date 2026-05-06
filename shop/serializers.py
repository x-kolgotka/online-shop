from rest_framework import serializers

from shop.models import CartItem, Order, OrderItem, Product


class ProductSerializer(serializers.ModelSerializer):
    class Meta:
        model = Product
        fields = ("id", "title", "description", "price", "stock", "created_at", "updated_at")
        read_only_fields = ("id", "created_at", "updated_at")


class CartItemSerializer(serializers.ModelSerializer):
    product_detail = ProductSerializer(source="product", read_only=True)
    subtotal = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = CartItem
        fields = ("id", "product", "product_detail", "quantity", "subtotal")

    def validate_product(self, product):
        if product.stock < 1:
            raise serializers.ValidationError("Товара нет на складе.")
        return product

    def validate(self, attrs):
        quantity = attrs.get("quantity", getattr(self.instance, "quantity", 1))
        product = attrs.get("product", getattr(self.instance, "product", None))
        if product and quantity > product.stock:
            raise serializers.ValidationError({"quantity": "Количество больше остатка на складе."})
        return attrs

    def create(self, validated_data):
        user = self.context["request"].user
        item, created = CartItem.objects.get_or_create(
            user=user,
            product=validated_data["product"],
            defaults={"quantity": validated_data["quantity"]},
        )
        if not created:
            item.quantity += validated_data["quantity"]
            self.instance = item
            self.validate({"product": item.product, "quantity": item.quantity})
            item.save(update_fields=["quantity"])
        return item


class OrderItemSerializer(serializers.ModelSerializer):
    subtotal = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = OrderItem
        fields = ("id", "product", "product_title", "price", "quantity", "subtotal")


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)

    class Meta:
        model = Order
        fields = ("id", "total", "created_at", "items")
        read_only_fields = fields
