from rest_framework import mixins, permissions, response, status, viewsets
from rest_framework.decorators import action

from shop.models import CartItem, Order, Product
from shop.permissions import IsProductEditorOrReadOnly
from shop.serializers import CartItemSerializer, OrderSerializer, ProductSerializer
from shop.services import create_order_from_cart


class ProductViewSet(viewsets.ModelViewSet):
    queryset = Product.objects.all()
    serializer_class = ProductSerializer
    permission_classes = (IsProductEditorOrReadOnly,)


class CartViewSet(viewsets.ModelViewSet):
    serializer_class = CartItemSerializer
    http_method_names = ("get", "post", "patch", "delete", "head", "options")

    def get_queryset(self):
        return CartItem.objects.filter(user=self.request.user).select_related("product")

    def perform_create(self, serializer):
        serializer.save()


class OrderViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = OrderSerializer
    permission_classes = (permissions.IsAuthenticated,)

    def get_queryset(self):
        return Order.objects.filter(user=self.request.user).prefetch_related("items")

    @action(detail=False, methods=("post",), url_path="checkout")
    def checkout(self, request):
        order = create_order_from_cart(request.user)
        serializer = self.get_serializer(order)
        return response.Response(serializer.data, status=status.HTTP_201_CREATED)
