/// <reference types="@sveltejs/kit" />

declare global {
  namespace App {
    interface Locals {
      session: import('$lib/api/session').Session | null;
    }
    interface PageData {
      session?: import('$lib/api/session').Session | null;
    }
    interface Error {
      code?: string;
    }
  }
}

export {};
