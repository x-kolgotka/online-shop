from decimal import Decimal

from django.contrib.auth import get_user_model
from rest_framework import serializers


User = get_user_model()


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)

    class Meta:
        model = User
        fields = ("id", "username", "email", "password", "balance")
        read_only_fields = ("id", "balance")

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)


class ProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ("id", "username", "email", "balance", "is_staff")
        read_only_fields = ("id", "username", "balance", "is_staff")


class BalanceTopUpSerializer(serializers.Serializer):
    amount = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("0.01"))

    def save(self, **kwargs):
        user = self.context["request"].user
        user.balance += self.validated_data["amount"]
        user.save(update_fields=["balance"])
        return user
