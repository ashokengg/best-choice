import React from 'react';

type Router = {
  push: jest.Mock;
  replace: jest.Mock;
  back: jest.Mock;
  forward: jest.Mock;
  refresh: jest.Mock;
  prefetch: jest.Mock;
};

export const router: Router = {
  push: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  forward: jest.fn(),
  refresh: jest.fn(),
  prefetch: jest.fn(),
};

let currentPathname = '/';
let currentSearchParams = new URLSearchParams();

export function setPathname(pathname: string) {
  currentPathname = pathname;
}

export function setSearchParams(params: URLSearchParams | string) {
  currentSearchParams = typeof params === 'string' ? new URLSearchParams(params) : params;
}

export function resetRouter() {
  router.push.mockReset();
  router.replace.mockReset();
  router.back.mockReset();
  router.forward.mockReset();
  router.refresh.mockReset();
  router.prefetch.mockReset();
  currentPathname = '/';
  currentSearchParams = new URLSearchParams();
}

export function useRouter() {
  return router;
}

export function usePathname() {
  return currentPathname;
}

export function useSearchParams() {
  return currentSearchParams;
}

export function redirect() {
  return undefined;
}

export function notFound() {
  throw new Error('NEXT_NOT_FOUND');
}

type LinkProps = React.AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string | object;
};

export function Link({ href, children, onClick, ...rest }: LinkProps) {
  const resolved = typeof href === 'string' ? href : '';
  return (
    <a
      href={resolved}
      onClick={(event) => {
        event.preventDefault();
        onClick?.(event);
      }}
      {...rest}
    >
      {children}
    </a>
  );
}

export default {
  router,
  resetRouter,
  setPathname,
  setSearchParams,
  useRouter,
  usePathname,
  useSearchParams,
  redirect,
  notFound,
  Link,
};
