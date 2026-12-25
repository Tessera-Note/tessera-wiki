import { browser } from '$app/environment';
import { env } from '$env/dynamic/public';

let serverBase = '';

export function setServerApiBase(value: string): void {
  serverBase = value.replace(/\/+$/, '');
}

export function apiBase(): string {
  return browser ? (env.PUBLIC_API_URL || '').replace(/\/+$/, '') : serverBase;
}
