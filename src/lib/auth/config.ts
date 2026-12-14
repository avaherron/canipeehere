/**
 * Sign-in settings, all decided with the owner. Change them here.
 */

/** Stay signed in this long; every visit renews it. */
export const SESSION_DAYS = 90;

/** A sign-in code (and the link in the same email) works this long, once. */
export const CODE_MINUTES = 15;

/** Wrong guesses allowed per code before it stops working. */
export const CODE_ATTEMPTS = 5;

/** New accounts one network can create per day (owner's decision: 5). */
export const NEW_ACCOUNTS_PER_NETWORK_PER_DAY = 5;

/** Sign-in emails one address can receive per hour, so nobody can flood an inbox. */
export const CODES_PER_EMAIL_PER_HOUR = 3;

/** Sign-in emails one network can request per hour, across all addresses. */
export const CODES_PER_NETWORK_PER_HOUR = 20;

/** Times one person can save answers per day, to slow down abuse. */
export const REVIEW_SAVES_PER_USER_PER_DAY = 50;

/** Feedback messages one person can send per day (see /feedback). */
export const FEEDBACK_PER_USER_PER_DAY = 5;
