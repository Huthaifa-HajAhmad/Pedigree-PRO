declare module "sql.js" {
  export interface SqlJsConfig {
    locateFile?: (file: string, prefix?: string) => string;
    onAbort?: (what: unknown) => void;
  }

  export interface SqlJsQueryExecResult {
    columns: string[];
    values: unknown[][];
  }

  export interface SqlJsStatement {
    bind(values?: unknown[]): boolean;
    step(): boolean;
    getAsObject(): Record<string, unknown>;
    run(values?: unknown[]): boolean;
    free(): boolean;
  }

  export interface SqlJsDatabase {
    run(sql: string, params?: unknown[]): SqlJsDatabase;
    exec(sql: string, params?: unknown[]): SqlJsQueryExecResult[];
    prepare(sql: string): SqlJsStatement;
    export(): Uint8Array;
    close(): void;
  }

  export interface SqlJsDatabaseConstructor {
    new (data?: ArrayLike<number> | null): SqlJsDatabase;
  }

  export interface SqlJsStatic {
    Database: SqlJsDatabaseConstructor;
  }

  export default function initSqlJs(config?: SqlJsConfig): Promise<SqlJsStatic>;
}
