/// <reference types="astro/client" />

declare global {
  namespace App {
    interface Locals {
      user?: {
        id: number;
        login: string;
        name: string;
      };
    }
  }
}

export {};
