# Runs the Start with Identity MCP server over stdio. Data comes from startwithidentity.com,
# so the container needs outbound HTTPS and nothing else (no keys, no volumes).
FROM node:22-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
USER node
ENTRYPOINT ["node", "src/stdio.js"]
