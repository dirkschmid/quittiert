// Minimale Typen für better-sqlite3 (das Paket bringt keine mit). Es kommt mit dem Prisma-Adapter in genau dessen Version.
declare module "better-sqlite3" {
  export default class Database {
    constructor(file: string, options?: { readonly?: boolean; fileMustExist?: boolean });
    prepare(sql: string): { get(...params: unknown[]): unknown; all(...params: unknown[]): unknown[]; run(...params: unknown[]): { changes: number } };
    exec(sql: string): this;
    pragma(source: string, options?: { simple?: boolean }): unknown;
    close(): void;
  }
}
