from django.contrib import admin
from .models import Blog, BlogImage, Comment, Like


@admin.register(Blog)
class BlogAdmin(admin.ModelAdmin):
    list_display = ['title', 'author_name', 'created_at']
    list_filter = ['created_at', 'author_name']
    search_fields = ['title', 'description', 'author_name']
    readonly_fields = ['id', 'created_at', 'updated_at']


@admin.register(BlogImage)
class BlogImageAdmin(admin.ModelAdmin):
    list_display = ['blog', 'alt_text', 'uploaded_at']
    list_filter = ['uploaded_at']


@admin.register(Comment)
class CommentAdmin(admin.ModelAdmin):
    list_display = ['blog', 'author_name', 'created_at']
    list_filter = ['created_at', 'author_name']
    search_fields = ['text', 'author_name']


@admin.register(Like)
class LikeAdmin(admin.ModelAdmin):
    list_display = ['blog', 'author_name', 'created_at']
    list_filter = ['created_at', 'author_name']