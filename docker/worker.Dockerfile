# O worker usa a mesma imagem da API, com outro comando (apps/api/src/worker.ts).
ARG API_IMAGE=coworking-api
FROM ${API_IMAGE}
CMD ["node", "dist/worker.js"]
