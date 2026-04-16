FROM node:20-alpine

WORKDIR /app

COPY package.json ./
RUN npm install --omit=dev

COPY . .

ENV NODE_ENV=production
ENV PORT=8080
ENV DATA_DIR=/var/data/work-stress

EXPOSE 8080

CMD ["npm", "start"]
