FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
COPY tsconfig.json ./

# Copy source files first
COPY src/ ./src/

RUN npm install
RUN npm run build

# Copy proto files to dist after build
RUN mkdir -p ./dist/protos && cp ./src/protos/*.proto ./dist/protos/

EXPOSE 3000

CMD ["npm", "start"]