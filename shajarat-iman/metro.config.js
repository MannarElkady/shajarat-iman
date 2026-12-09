const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Drizzle migrations are .sql files imported by src/db/migrations/migrations.js.
config.resolver.sourceExts.push('sql');

// The hadith library (HadeethEnc, agreed-upon hadith) ships as `.heen` data files read when needed, not inside the JS bundle.
config.resolver.assetExts.push('heen');

module.exports = config;
