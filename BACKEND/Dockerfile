# Imagen base con soporte vigente (Node 18 ya no recibe actualizaciones)
FROM node:25-alpine
WORKDIR /app

# 1) Solo archivos de dependencias (aprovecha la caché de Docker)
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# 2) Código de la aplicación
COPY src/ ./src/
COPY sql/ ./sql/

# 3) Carpetas de documentos con permisos para el usuario sin privilegios
RUN mkdir -p uploads/documentos uploads/contracts && chown -R node:node /app/uploads

# 4) No ejecutar como administrador (root)
USER node

# 5) Puerto real en que escucha la API
EXPOSE 4000
CMD ["node", "src/app.js"]
