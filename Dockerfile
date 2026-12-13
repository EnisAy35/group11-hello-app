# Group 11 - Hello App container for Azure App Service (Linux)
FROM node:20-bookworm-slim

# --- SSH (App Service Web SSH connects to port 2222 with root:Docker!) ---
RUN apt-get update \
    && apt-get install -y --no-install-recommends openssh-server dialog \
    && echo "root:Docker!" | chpasswd \
    && mkdir -p /run/sshd \
    && rm -rf /var/lib/apt/lists/*
COPY sshd_config /etc/ssh/sshd_config

# --- Application ---
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY index.js ./

# --- Startup script (starts sshd, then the web server) ---
COPY init.sh /usr/local/bin/init.sh
# Strip Windows CRLF line endings in case the files were checked out on Windows
RUN sed -i 's/\r$//' /usr/local/bin/init.sh /etc/ssh/sshd_config \
    && chmod +x /usr/local/bin/init.sh

ENV PORT=8080
# 8080 = web app, 2222 = SSH
EXPOSE 8080 2222

ENTRYPOINT ["/usr/local/bin/init.sh"]
