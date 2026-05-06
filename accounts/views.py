from rest_framework import generics, permissions, response, status

from accounts.serializers import BalanceTopUpSerializer, ProfileSerializer, RegisterSerializer


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = (permissions.AllowAny,)


class ProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = ProfileSerializer

    def get_object(self):
        return self.request.user


class BalanceTopUpView(generics.GenericAPIView):
    serializer_class = BalanceTopUpSerializer

    def post(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return response.Response(ProfileSerializer(user).data, status=status.HTTP_200_OK)
