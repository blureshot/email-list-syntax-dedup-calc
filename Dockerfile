FROM node:20-alpine
LABEL org.opencontainers.image.source="https://github.com/blureshot/email-list-syntax-dedup-calc" \
      org.opencontainers.image.description="Offline email list cleaner: syntax check, dedup, role addresses, domain typo hints, clean CSV. No SMTP. CLI." \
      org.opencontainers.image.licenses="MIT"
WORKDIR /app
COPY package.json LICENSE ./
COPY src ./src
COPY bin ./bin
USER node
ENTRYPOINT ["node", "/app/bin/email-dedup.js"]
CMD ["--help"]
