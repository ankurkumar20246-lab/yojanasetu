/**
 * Compatibility facade re-exporting the language registry and scheme snapshot.
 * App code imports from `./languages` or `./schemes` directly so the main entry
 * chunk does not pull the scheme catalogue.
 */

export * from "./languages";
export * from "./schemes";
