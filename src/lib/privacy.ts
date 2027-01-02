// The one copy lives with the Cloud Functions, which move private details off
// `users`; the app re-exports it so both agree on what a demo account is.
export * from '../../functions/src/shared/privacy';
