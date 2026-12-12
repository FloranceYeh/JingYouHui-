FROM mysql:8.4 AS build
ARG NODE_VERSION=24.21.0
RUN set -eu; case "$(uname -m)" in x86_64) arch=x64 ;; aarch64) arch=arm64 ;; *) exit 1 ;; esac; \
    file="node-v${NODE_VERSION}-linux-${arch}.tar.xz"; \
    curl -fsSLO --retry 3 "https://nodejs.org/dist/v${NODE_VERSION}/${file}"; \
    curl -fsSL --retry 3 "https://nodejs.org/dist/v${NODE_VERSION}/SHASUMS256.txt" | grep "  ${file}$" | sha256sum -c -; \
    tar -xJf "$file" -C /usr/local --strip-components=1; rm "$file"; \
    npm install -g pnpm@12.6.0

WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY server/package.json server/package.json
RUN pnpm --filter ./server install --frozen-lockfile --ignore-scripts
WORKDIR /app/server
COPY server/prisma/schema.prisma prisma/schema.prisma
RUN ./node_modules/.bin/prisma generate
COPY server/tsconfig.json ./
COPY server/src src
RUN ./node_modules/.bin/tsc -p tsconfig.json && node -e "require('sharp'); require('argon2')"

FROM mysql:8.4
COPY --from=build /usr/local/bin/node /usr/local/bin/node
COPY --from=build /app/node_modules /app/node_modules
WORKDIR /app/server
COPY --from=build /app/server/node_modules node_modules
COPY --from=build /app/server/dist dist
COPY server/prisma/schema.prisma prisma/schema.prisma
COPY server/prisma/migrations prisma/migrations
COPY server/prisma/posters prisma/posters
COPY --chmod=755 server/docker-entrypoint.sh /usr/local/bin/ccc-start
RUN useradd --system --create-home ccc && mkdir uploads private-exchange-media portfolio-uploads && chown ccc:ccc uploads private-exchange-media portfolio-uploads
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000
VOLUME ["/app/server/uploads", "/app/server/private-exchange-media", "/app/server/portfolio-uploads"]
EXPOSE 3000
HEALTHCHECK --start-period=120s --interval=10s --timeout=5s \
  CMD curl -fsS "http://127.0.0.1:${PORT}/api/schools" >/dev/null || exit 1
ENTRYPOINT ["/usr/local/bin/ccc-start"]
