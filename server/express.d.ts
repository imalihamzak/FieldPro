declare module "express" {
  import type { IncomingMessage, ServerResponse } from "node:http";
  export interface Request extends IncomingMessage {
    ip: string;
    body: Record<string, any>;
    params: Record<string, string>;
    query: Record<string, string>;
    path: string;
    get(s: string): string | undefined;
  }
  export interface Response extends ServerResponse {
    status(n: number): Response;
    json(o: unknown): Response;
    send(o: unknown): Response;
    cookie(k: string, v: string, opts: object): Response;
    sendFile(s: string, options?: { root: string }): void;
    type(s: string): Response;
  }
  type Handler = (
    req: Request,
    res: Response,
    next: (err?: unknown) => void,
  ) => unknown;
  interface App {
    get(p: string | RegExp, h: Handler): void;
    post(p: string, h: Handler): void;
    use(...h: any[]): void;
    listen(port: number, host: string, f?: () => void): import("http").Server;
  }
  function express(): App;
  namespace express {
    function json(opts: object): Handler;
    function static(s: string): Handler;
  }
  export default express;
}
