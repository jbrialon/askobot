// A new build number each time the server starts
const buildNumber = Math.floor(Math.random() * 9000) + 1000;

export const ASKOS_VERSION = `v0.2.${buildNumber}-alpha`;
