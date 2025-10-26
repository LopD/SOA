FROM node:20-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./
COPY tsconfig.json ./

# Install dependencies
RUN npm install

# Copy source code
COPY src ./src

# Create uploads directory
RUN mkdir -p uploads

# Build TypeScript
RUN npm run build

# Copy proto files to dist after build
RUN mkdir -p ./dist/protos && cp ./src/protos/*.proto ./dist/protos/

# Expose port
EXPOSE 3005

# Start the service
CMD ["npm", "start"]