import { AsyncLocalStorage } from "node:async_hooks";

type CacheNode<Result> = { result?: { value: Result }; next: Map<unknown, CacheNode<Result>> };

const scopes = new AsyncLocalStorage<object>();

export const withRequestScope = <Result>(handle: () => Promise<Result>) => scopes.run({}, handle);

export function requestCache<Args extends unknown[], Result>(
  operation: (...args: Args) => Result,
): (...args: Args) => Result {
  const requests = new WeakMap<object, CacheNode<Result>>();
  return (...args) => {
    const scope = scopes.getStore();
    if (!scope) return operation(...args);
    let node = requests.get(scope);
    if (!node) {
      node = { next: new Map() };
      requests.set(scope, node);
    }
    for (const argument of args) {
      let child = node.next.get(argument);
      if (!child) {
        child = { next: new Map() };
        node.next.set(argument, child);
      }
      node = child;
    }
    if (node.result) return node.result.value;
    const value = operation(...args);
    node.result = { value };
    return value;
  };
}
