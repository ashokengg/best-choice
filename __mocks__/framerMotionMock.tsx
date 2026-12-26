import React from "react";

function createMotionComponent(tag: string) {
  const Component = (props: Record<string, unknown>) => {
    const {
      variants,
      initial,
      animate,
      exit,
      whileHover,
      whileTap,
      whileInView,
      transition,
      layout,
      layoutId,
      viewport,
      ...rest
    } = props;
    return React.createElement(tag, rest as never);
  };
  Component.displayName = `Motion(${tag})`;
  return Component;
}

const cache = new Map<string, unknown>();

export const motion = new Proxy(
  {},
  {
    get(_target, tag: string) {
      if (typeof tag !== "string") return undefined;
      if (!cache.has(tag)) cache.set(tag, createMotionComponent(tag));
      return cache.get(tag);
    },
  },
);

export const AnimatePresence = ({
  children,
}: {
  children?: React.ReactNode;
}) => <>{children}</>;

export default { motion, AnimatePresence };
