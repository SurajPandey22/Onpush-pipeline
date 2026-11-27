FROM node:22-alpine

ENV NODE_ENV=production \
    PORT=5000

WORKDIR /app

COPY app.js .

EXPOSE 5000

CMD ["node", "app.js"]
