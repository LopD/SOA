FROM node:20-alpine as build

WORKDIR /app

COPY package*.json ./
COPY tsconfig.json ./

# Copy source files first
COPY public/ ./public/
COPY src/ ./src/

RUN npm install --legacy-peer-deps

ENV GENERATE_SOURCEMAP=false
ENV TSC_COMPILE_ON_ERROR=true
ENV SKIP_PREFLIGHT_CHECK=true

RUN npm run build

FROM nginx:alpine

COPY --from=build /app/build /usr/share/nginx/html

COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 4000

CMD ["nginx", "-g", "daemon off;"]