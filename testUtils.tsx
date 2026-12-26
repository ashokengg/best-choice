import React, { act } from "react";
import { mount, type ReactWrapper } from "enzyme";
import { CartProvider } from "@/app/context/CartContext";
import { FavoritesProvider } from "@/app/context/FavoritesContext";
import { AvailabilityProvider } from "@/app/context/AvailabilityContext";
import { AccountRoleProvider } from "@/app/context/AccountRoleContext";
import { SearchProvider } from "@/app/components/searchBar";

type FetchResponse = {
  ok?: boolean;
  status?: number;
  json?: unknown;
};

/**
 * Builds a minimal Response-like object for fetch mocks.
 */
export function jsonResponse(
  body: unknown,
  init: { ok?: boolean; status?: number } = {},
): { ok: boolean; status: number; json: () => Promise<unknown> } {
  const status = init.status ?? (init.ok === false ? 500 : 200);
  return {
    ok: init.ok ?? (status >= 200 && status < 300),
    status,
    json: () => Promise.resolve(body),
  };
}

/**
 * Installs a global fetch mock that resolves routes from a map of path -> response.
 * Unmatched requests return a 404 JSON response.
 */
export function mockFetch(
  routes: Record<string, FetchResponse | (() => FetchResponse)>,
) {
  const fetchMock = jest.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;
    const path = url.split("?")[0];
    const key =
      init?.method && init.method !== "GET" ? `${init.method} ${path}` : path;
    const entry = routes[key] ?? routes[path] ?? routes[`* ${path}`];
    if (!entry) {
      return Promise.resolve(
        jsonResponse({ error: `Unhandled ${key}` }, { status: 404 }),
      );
    }
    const response = typeof entry === "function" ? entry() : entry;
    return Promise.resolve(
      jsonResponse(response.json ?? {}, {
        ok: response.ok,
        status: response.status,
      }),
    );
  });
  (global as unknown as { fetch: typeof fetch }).fetch =
    fetchMock as unknown as typeof fetch;
  return fetchMock;
}

/**
 * Collects text content from an enzyme ReactWrapper tree without relying on
 * enzyme's broken `.text()` / `.html()` under the React 19 adapter.
 */
export function collectText(wrapper: ReactWrapper): string {
  const parts: string[] = [];
  const walk = (node: any): void => {
    if (node === null || node === undefined || typeof node === 'boolean') return;
    if (typeof node === 'string' || typeof node === 'number') {
      parts.push(String(node));
      return;
    }
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (node.props) {
      walk(node.props.children);
    }
  };

  const visitWrapper = (w: ReactWrapper): void => {
    w.forEach((n: any) => {
      let props: any;
      try {
        props = typeof n.props === 'function' ? n.props() : undefined;
      } catch {
        props = undefined;
      }
      if (props && props.children !== undefined) {
        walk(props.children);
      }
      let kids: ReactWrapper | undefined;
      try {
        kids = n.children();
      } catch {
        kids = undefined;
      }
      if (kids && kids.length) visitWrapper(kids);
    });
  };

  visitWrapper(wrapper);
  return parts.join('');
}

/**
 * Flushes pending microtasks/timers wrapped in act().
 */
export async function flush(): Promise<void> {
  for (let i = 0; i < 4; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

/**
 * Flushes pending async work and refreshes the enzyme wrapper tree so it
 * reflects state updates triggered by resolved promises.
 */
export async function flushTree(wrapper: ReactWrapper): Promise<void> {
  for (let i = 0; i < 4; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    wrapper.update();
  }
}

/**
 * Mounts a component inside all application providers.
 */
export function mountWithProviders(
  element: React.ReactElement,
  options: {
    withAccountRole?: boolean;
    withFavorites?: boolean;
    withAvailability?: boolean;
    withSearch?: boolean;
  } = {},
): ReactWrapper {
  const {
    withAccountRole = true,
    withFavorites = true,
    withAvailability = true,
    withSearch = true,
  } = options;

  let tree: React.ReactElement = element;
  if (withSearch) tree = <SearchProvider>{tree}</SearchProvider>;
  if (withAccountRole) tree = <AccountRoleProvider>{tree}</AccountRoleProvider>;
  if (withFavorites) tree = <FavoritesProvider>{tree}</FavoritesProvider>;
  if (withAvailability)
    tree = <AvailabilityProvider>{tree}</AvailabilityProvider>;
  tree = <CartProvider>{tree}</CartProvider>;

  // @types/enzyme references a nested React 16/17 types copy that conflicts with
  // React 19 types; cast the mount helper through unknown to keep runtime intact.
  const mountFn = mount as unknown as (node: unknown) => ReactWrapper;
  return mountFn(tree);
}

/**
 * Finds a button whose rendered text matches the label.
 */
export function findButton(wrapper: ReactWrapper, label: string) {
  return wrapper.find('button').filterWhere((button) => collectText(button) === label);
}
