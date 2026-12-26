const font = (name) => {
  const loader = () => ({
    variable: `--font-${name}`,
    className: `font-${name}`,
    style: {},
  });
  loader.variable = `--font-${name}`;
  return loader;
};

module.exports = {
  Geist: font("geist"),
  Geist_Mono: font("geist-mono"),
  __esModule: true,
};
