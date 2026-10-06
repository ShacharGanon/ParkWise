FROM node:20-alpine

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm install

# Copy application source code
COPY . .

# Build TypeScript to JavaScript
RUN npm run build

# Expose backend API port
EXPOSE 5000

# Start compiled server
CMD ["node", "dist/server.js"]
