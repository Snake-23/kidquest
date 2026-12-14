#!/bin/sh
# Concatenate the card sources into the single module that HA serves.
set -e
cd "$(dirname "$0")"
cat src/00-emoji.js src/01-i18n.js src/02-styles.js src/03-card.js src/04-extra.js > custom_components/kidquest/www/kidquest-card.js
echo "built $(wc -c < custom_components/kidquest/www/kidquest-card.js) bytes"
