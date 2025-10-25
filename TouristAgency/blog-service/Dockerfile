FROM python:3.11-slim

WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    postgresql-client \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements and install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy project
COPY . .

# Create media directory for uploads
RUN mkdir -p media/blog_images

# Copy startup script
COPY startup.sh .
RUN chmod +x startup.sh

# Expose port
EXPOSE 3003

# Run startup script
CMD ["./startup.sh"]