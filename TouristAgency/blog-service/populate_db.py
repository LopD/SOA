#!/usr/bin/env python
import os
import django
from datetime import datetime, timedelta

# Setup Django environment
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'blogservice.settings')
django.setup()

from blog.models import Blog, Comment, Like

def create_initial_posts():
    # DrMisic user info
    author_id = 1
    author_name = "DrMisic"

    # Create sample blog posts
    posts_data = [
        {
            'title': 'Dobrodošli na naš blog!',
            'description': """# Dobrodošli na naš novi blog sistem!

Pozdrav svima! Ovo je naš prvi blog post na novom sistemu.

## Funkcionalnosti

Naš blog sistem podržava:
- **Markdown** formatiranje
- Komentare
- Lajkove
- Upload slika

## Kako koristiti markdown

Možete koristiti različite markdown elemente:

```python
def hello_world():
    print("Hello, world!")
```

> Ovo je citat

- Lista stavka 1
- Lista stavka 2
- Lista stavka 3

**Boldan tekst** i *italic tekst*

Nadamo se da će vam se svideti!"""
        },
        {
            'title': 'Turizam u Srbiji - Najbolje destinacije',
            'description': """# Turizam u Srbiji 🇷🇸

Srbija je zemlja bogata istorijom, kulturom i prirodnim lepotama. Evo nekih must-visit destinacija:

## Beograd
Glavni grad Srbije, poznat po bogatom noćnom životu i Kalemegdanskoj tvrđavi.

## Novi Sad
Grad na Dunavu, domaćin EXIT festivala i poznata Petrovaradinska tvrđava.

## Zlatibor
Planina idealna za zimovanje i letovanje, sa čistim vazduhom i prelepeom prirodom.

## Đavolja varoš
Jedinstvena prirodna formacija sa kamenim stubovima.

## Studenica
Manastir iz 12. veka, deo svetske kulturne baštine UNESCO.

---

*Posetite ove predivne lokacije i uživajte u lepotama Srbije!*"""
        },
        {
            'title': 'Saveti za putovanja',
            'description': """# Korisni saveti za putovanja ✈️

## Pre puta
- Proverite validnost pasoša
- Rezervišite smeštaj unapred
- Informišite se o lokalnim običajima

## Tokom puta
- Držite kopije dokumenata
- Imajte kontakt informacije ambasade
- Budite oprezni sa lokalnim prevozom

## Pakovanje
- Pakujte samo najnužnije
- Ostavite prostor za suvenire
- Nosite lekove u ručnom prtljagu

**Srećan put!** 🌍"""
        }
    ]

    created_posts = []
    
    for i, post_data in enumerate(posts_data):
        # Check if post already exists
        if not Blog.objects.filter(title=post_data['title']).exists():
            blog = Blog.objects.create(
                title=post_data['title'],
                description=post_data['description'],
                author_id=author_id,
                author_name=author_name
            )
            
            # Adjust creation time to make posts appear at different times
            blog.created_at = datetime.now() - timedelta(days=len(posts_data)-i-1)
            blog.save()
            
            created_posts.append(blog)
            
            # Add some sample comments
            if i == 0:  # Add comments to first post
                Comment.objects.create(
                    blog=blog,
                    author_id=author_id,
                    author_name=author_name,
                    text="Odličan početak! Jedva čekam da vidim još postova."
                )
            
            # Add some likes
            if i <= 1:  # Add likes to first two posts
                Like.objects.create(
                    blog=blog,
                    author_id=author_id,
                    author_name=author_name
                )
            
            print(f'Successfully created post: "{blog.title}"')
        else:
            print(f'Post already exists: "{post_data["title"]}"')
    
    print(f'Created {len(created_posts)} new blog posts!')

if __name__ == '__main__':
    create_initial_posts()