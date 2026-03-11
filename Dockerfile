FROM oven/bun:1-alpine
WORKDIR /app
COPY agent.ts .

# Bake /etc/hosts so DNS resolves on read-only filesystems (e.g. Lambda)
COPY hosts /etc/hosts

EXPOSE 8080
CMD ["bun", "run", "agent.ts"]
