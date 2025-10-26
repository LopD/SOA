from rest_framework import viewsets, status
from rest_framework.decorators import action, api_view, authentication_classes, permission_classes
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticatedOrReadOnly
from django.shortcuts import get_object_or_404
import requests
from django.conf import settings
from .models import Blog, BlogImage, Comment, Like
from .serializers import (
    BlogSerializer, BlogCreateUpdateSerializer,
    CommentSerializer, LikeSerializer
)
from .auth import AuthServiceAuthentication


class BlogViewSet(viewsets.ModelViewSet):
    serializer_class = BlogSerializer
    authentication_classes = [AuthServiceAuthentication]
    permission_classes = [IsAuthenticatedOrReadOnly]

    def get_allowed_blog_authors(self, user_data):
        """Get list of user IDs whose blogs current user can read"""
        # Handle AnonymousUser case
        if not hasattr(user_data, '__getitem__'):
            return []
            
        try:
            follower_service_url = getattr(settings, 'FOLLOWER_SERVICE_URL', 'http://localhost:3004')
            
            # Make request to follower service to get allowed authors
            response = requests.get(
                f"{follower_service_url}/api/allowed-blog-authors",
                headers={'Authorization': f'Bearer {self.request.auth}'},
                timeout=5
            )
            
            if response.status_code == 200:
                return response.json().get('userIds', [user_data.id])
            else:
                # Fallback: only show own blogs if follower service fails
                return [user_data.id]
        except requests.RequestException:
            # Fallback: only show own blogs if follower service fails
            return [user_data.id]

    def get_queryset(self):
        # For testing, show all blogs regardless of authentication/following
        # TODO: Re-enable filtering based on following relationships later
        return Blog.objects.all().order_by('-created_at')
    
    def get_serializer_class(self):
        if self.action in ['create', 'update', 'partial_update']:
            return BlogCreateUpdateSerializer
        return BlogSerializer

    def create(self, request, *args, **kwargs):
        try:
            # Validate basic data without serializer complications
            if not request.data.get('title') or not request.data.get('description'):
                return Response({'error': 'Title and description are required'}, 
                              status=status.HTTP_400_BAD_REQUEST)
            
            # Create blog directly
            user_data = request.user
            if not user_data or not hasattr(user_data, 'id'):
                return Response({'error': 'Authentication required'}, 
                              status=status.HTTP_401_UNAUTHORIZED)
            
            from django.db import transaction
            with transaction.atomic():
                blog = Blog.objects.create(
                    title=request.data['title'],
                    description=request.data['description'],
                    author_id=user_data.id,
                    author_name=user_data.username
                )
                # from rest_framework.serializers import ValidationError
                # from .serializers import BlogImageCreationSerializer
                # for img in request.FILES['images']:
                #     srzled = BlogImageCreationSerializer(data={
                #         'blog': blog
                #         'images':File
                #     })
                #     srzled.is_valid(raise_exception=True)
                #     srzled.save()
                images = request.FILES.getlist('images')
                for image_file in images:
                    BlogImage.objects.create(blog=blog, image=image_file)
            
            # # Return created blog using BlogSerializer
            response_serializer = BlogSerializer(blog)
            return Response(response_serializer.data, status=status.HTTP_201_CREATED)
            
        
            
        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
    
    def perform_update(self, serializer):
        user_data = self.request.user
        if serializer.instance.author_id != user_data.id:
            raise PermissionError("You can only edit your own blogs")
        serializer.save()
    
    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticatedOrReadOnly])
    def add_comment(self, request, pk=None):
        blog = self.get_object()
        user_data = request.user

        # Check if user can comment (must follow the blog author)
        if blog.author_id != user_data.id:  # Allow commenting on own blogs
            try:
                follower_service_url = getattr(settings, 'FOLLOWER_SERVICE_URL', 'http://localhost:3004')
                response = requests.get(
                    f"{follower_service_url}/api/is-following/{blog.author_id}",
                    headers={'Authorization': f'Bearer {request.auth}'},
                    timeout=5
                )
                
                if response.status_code != 200 or not response.json().get('isFollowing', False):
                    return Response(
                        {'error': 'You can only comment on blogs of users you follow'}, 
                        status=status.HTTP_403_FORBIDDEN
                    )
            except requests.RequestException:
                return Response(
                    {'error': 'Unable to verify following status'}, 
                    status=status.HTTP_503_SERVICE_UNAVAILABLE
                )
        
        serializer = CommentSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(
                blog=blog,
                author_id=user_data.id,
                author_name=user_data.username
            )
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticatedOrReadOnly])
    def toggle_like(self, request, pk=None):
        blog = self.get_object()
        user_data = request.user
        
        try:
            # If like exists, remove it (unlike)
            like = Like.objects.get(blog=blog, author_id=user_data.id)
            like.delete()
            return Response({'status': 'unliked', 'action': 'removed'}, status=status.HTTP_200_OK)
        except Like.DoesNotExist:
            # If like doesn't exist, create it (like)
            like = Like.objects.create(
                blog=blog,
                author_id=user_data.id,
                author_name=user_data.username
            )
            return Response({'status': 'liked', 'action': 'added'}, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=['post'], permission_classes=[IsAuthenticatedOrReadOnly])
    def create_simple(self, request):
        """Simple blog creation without serializer validation issues"""
        try:
            data = request.data
            user_data = request.user
            
            # Validate required fields
            if not data.get('title') or not data.get('description'):
                return Response({'error': 'Title and description are required'}, 
                              status=status.HTTP_400_BAD_REQUEST)
            
            # Create blog
            blog = Blog.objects.create(
                title=data['title'],
                description=data['description'],
                author_id=user_data.id,
                author_name=user_data.username
            )
            
            # Return created blog using full serializer
            response_serializer = BlogSerializer(blog)
            return Response(response_serializer.data, status=status.HTTP_201_CREATED)
            
        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class CommentViewSet(viewsets.ModelViewSet):
    serializer_class = CommentSerializer
    authentication_classes = [AuthServiceAuthentication]
    permission_classes = [IsAuthenticatedOrReadOnly]
    
    def get_queryset(self):
        blog_id = self.request.query_params.get('blog_id')
        if blog_id:
            return Comment.objects.filter(blog_id=blog_id)
        return Comment.objects.all()
    
    def perform_create(self, serializer):
        user_data = self.request.user
        blog_id = self.request.data.get('blog_id')
        blog = get_object_or_404(Blog, id=blog_id)
        
        serializer.save(
            blog=blog,
            author_id=user_data.id,
            author_name=user_data.username
        )
    
    def perform_update(self, serializer):
        user_data = self.request.user
        if serializer.instance.author_id != user_data.id:
            raise PermissionError("You can only edit your own comments")
        serializer.save()


class LikeViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = LikeSerializer
    authentication_classes = [AuthServiceAuthentication]
    
    def get_queryset(self):
        blog_id = self.request.query_params.get('blog_id')
        if blog_id:
            return Like.objects.filter(blog_id=blog_id)
        return Like.objects.all()


@api_view(['POST'])
@authentication_classes([AuthServiceAuthentication])
@permission_classes([IsAuthenticatedOrReadOnly])
def create_blog_simple(request):
    """Simple blog creation endpoint without serializer validation issues"""
    try:
        data = request.data
        user_data = request.user
        
        # Validate required fields
        if not data.get('title') or not data.get('description'):
            return Response({'error': 'Title and description are required'}, 
                          status=status.HTTP_400_BAD_REQUEST)
        
        # Create blog
        blog = Blog.objects.create(
            title=data['title'],
            description=data['description'],
            author_id=user_data.id,
            author_name=user_data.username
        )
        
        # Return created blog
        response_data = {
            'id': str(blog.id),
            'title': blog.title,
            'description': blog.description,
            'author_id': blog.author_id,
            'author_name': blog.author_name,
            'created_at': blog.created_at.isoformat(),
            'updated_at': blog.updated_at.isoformat()
        }
        
        return Response(response_data, status=status.HTTP_201_CREATED)
        
    except Exception as e:
        return Response({'error': str(e)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)