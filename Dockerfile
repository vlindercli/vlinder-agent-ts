FROM oven/bun:1-alpine
WORKDIR /app
COPY agent.ts .
EXPOSE 8080
CMD ["bun", "run", "agent.ts"]
