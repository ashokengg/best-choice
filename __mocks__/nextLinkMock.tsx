import React from "react";

type LinkProps = React.AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string | { pathname?: string };
  prefetch?: boolean;
  replace?: boolean;
  scroll?: boolean;
};

export default function Link({
  href,
  children,
  onClick,
  prefetch,
  replace,
  scroll,
  ...rest
}: LinkProps) {
  const resolved =
    typeof href === "string"
      ? href
      : href && typeof href === "object"
        ? (href.pathname ?? "")
        : "";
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
