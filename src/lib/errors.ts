import { authErrorMessage } from './authErrors';

/** An error whose message was written for the person using the app ("Camera access is off…"). */
export class PlainError extends Error {}

const OFFLINE = 'No connection. Check your internet and try again.';

const MESSAGES: Record<string, string> = {
  unavailable: OFFLINE,
  'functions/unavailable': OFFLINE,
  'deadline-exceeded': 'That took too long. Check your internet and try again.',
  'functions/deadline-exceeded': 'That took too long. Check your internet and try again.',
  'permission-denied': 'You don’t have permission to do that.',
  'functions/permission-denied': 'You don’t have permission to do that.',
  unauthenticated: 'Please sign out and log in again.',
  'functions/unauthenticated': 'Please sign out and log in again.',
};

/**
 * What to show when something fails. Firebase's own text ("Missing or
 * insufficient permissions", "INTERNAL") never reaches the screen: a problem
 * we know gets a plain sentence, and anything else gets `fallback`, which says
 * what didn't work. The real error goes to the console.
 */
export function errorMessage(e: unknown, fallback: string): string {
  if (e instanceof PlainError) return e.message;
  const { code, message } = (e ?? {}) as { code?: string; message?: string };
  console.warn('[error]', code ?? '', message ?? e);
  return (code && MESSAGES[code]) || authErrorMessage(e, fallback);
}
