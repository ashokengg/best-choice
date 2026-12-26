import React from "react";

type ImageProps = React.ImgHTMLAttributes<HTMLImageElement> & {
  src: string | { src: string };
  fill?: boolean;
  priority?: boolean;
  quality?: number;
  sizes?: string;
  loader?: unknown;
  unoptimized?: boolean;
};

export default function Image({
  src,
  fill,
  priority,
  quality,
  sizes,
  loader,
  unoptimized,
  alt,
  ...rest
}: ImageProps) {
  const resolved = typeof src === "string" ? src : src?.src;
  return <img src={resolved} alt={alt} {...rest} />;
}
