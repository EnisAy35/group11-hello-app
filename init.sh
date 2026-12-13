#!/bin/sh
set -e

# Make App Service app settings (KEYVAULT_URL etc.) visible in SSH sessions
printenv | grep -v -E '^(HOME|PWD|SHLVL|_)=' | sed 's/^\([^=]*\)=\(.*\)$/export \1="\2"/' >> /etc/profile

echo "Starting SSH server on port 2222..."
/usr/sbin/sshd

echo "Starting web server on port ${PORT}..."
exec node /app/index.js
