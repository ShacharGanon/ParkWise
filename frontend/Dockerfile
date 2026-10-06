FROM node:20-alpine

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm install

# Copy application source code
COPY . .

# Expose Vite dev server port
EXPOSE 5173

# Run Vite server exposed to all network interfaces for container mapping
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
