// Minimale Typen für better-sqlite3 (das Paket bringt keine mit). Nur, was die Tests brauchen.
declare module "better-sqlite3" {
  export default class Database {
    constructor(file: string, options?: { readonly?: boolean; fileMustExist?: boolean });
    prepare(sql: string): { get(...params: unknown[]): unknown; all(...params: unknown[]): unknown[] };
    exec(sql: string): this;
    pragma(source: string, options?: { simple?: boolean }): unknown;
    close(): void;
  }
}
