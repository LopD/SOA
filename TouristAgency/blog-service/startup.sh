#!/bin/bash

# Wait for database to be ready
until python manage.py dbshell --command="SELECT 1;" > /dev/null 2>&1; do
    echo "Waiting for database..."
    sleep 2
done

echo "Database is ready!"

# Run migrations
python manage.py makemigrations
python manage.py migrate

# Start Django server
python manage.py runserver 0.0.0.0:3003
# python.exe .\manage.py runserver 0.0.0.0:3003