from rest_framework import serializers
from .models import Blog, BlogImage, Comment, Like
import markdown


class BlogImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = BlogImage
        fields = ['id', 'image', 'alt_text', 'uploaded_at']


class BlogImageCreationSerializer(serializers.ModelSerializer):
    class Meta:
        model = BlogImage
        fields = '__all__'


class CommentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Comment
        fields = ['id', 'author_id', 'author_name', 'text', 'created_at', 'updated_at']
        read_only_fields = ['id', 'author_id', 'author_name', 'created_at', 'updated_at']


class LikeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Like
        fields = ['id', 'author_id', 'author_name', 'created_at']
        read_only_fields = ['id', 'created_at']


class BlogSerializer(serializers.ModelSerializer):
    images = BlogImageSerializer(many=True, read_only=True)
    comments = CommentSerializer(many=True, read_only=True)
    likes = LikeSerializer(many=True, read_only=True)
    likes_count = serializers.SerializerMethodField()
    comments_count = serializers.SerializerMethodField()
    description_html = serializers.SerializerMethodField()
    
    class Meta:
        model = Blog
        fields = [
            'id', 'title', 'description', 'description_html', 
            'created_at', 'updated_at', 'author_id', 'author_name',
            'images', 'comments', 'likes', 'likes_count', 'comments_count'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']
    
    def get_likes_count(self, obj):
        return obj.likes.count()
    
    def get_comments_count(self, obj):
        return obj.comments.count()
    
    def get_description_html(self, obj):
        return markdown.markdown(obj.description, extensions=['codehilite', 'fenced_code'])


class BlogCreateUpdateSerializer(serializers.ModelSerializer):
    images = serializers.ListField(
        child=serializers.ImageField(),
        write_only=True,
        required=False
    )
    
    class Meta:
        model = Blog
        fields = ['title', 'description', 'images']
    
    def create(self, validated_data):
        images_data = validated_data.pop('images', [])
        # author_id and author_name should be passed from the view
        blog = Blog.objects.create(**validated_data)
        
        for image_data in images_data:
            BlogImage.objects.create(blog=blog, image=image_data)
        
        return blog
    
    def update(self, instance, validated_data):
        images_data = validated_data.pop('images', [])
        
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        
        if images_data:
            for image_data in images_data:
                BlogImage.objects.create(blog=instance, image=image_data)
        
        return instance