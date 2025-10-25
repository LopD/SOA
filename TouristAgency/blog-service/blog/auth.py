import requests
from django.conf import settings
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed


def verify_token_with_auth_service(token):
    try:
        response = requests.get(
            f"{settings.AUTH_SERVICE_URL}/verify",
            headers={'Authorization': f'Bearer {token}'},
            timeout=5
        )
        if response.status_code == 200:
            return response.json().get('user')
        return None
    except requests.RequestException:
        return None


class DictUser:
    def __init__(self, user_data):
        self.id = user_data['id']
        self.username = user_data['username']
        self.email = user_data['email']
        self.role = user_data['role']
        self.is_authenticated = True
        
    def __getitem__(self, key):
        return getattr(self, key)

class AuthServiceAuthentication(BaseAuthentication):
    def authenticate(self, request):
        auth_header = request.META.get('HTTP_AUTHORIZATION')
        if not auth_header:
            return None
            
        if not auth_header.startswith('Bearer '):
            return None
            
        token = auth_header.split(' ')[1]
        user_data = verify_token_with_auth_service(token)
        
        if not user_data:
            raise AuthenticationFailed('Invalid token')
            
        return (DictUser(user_data), token)