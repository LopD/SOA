FROM node:20-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./
COPY tsconfig.json ./

# Install dependencies
RUN npm install

# Copy source code
COPY src ./src

# Build TypeScript
RUN npm run build

# Copy proto files to dist after build
RUN mkdir -p ./dist/src/protos && cp ./src/protos/*.proto ./dist/src/protos/

# Expose port
EXPOSE 8080

# Start the gateway
CMD ["npm", "start"]