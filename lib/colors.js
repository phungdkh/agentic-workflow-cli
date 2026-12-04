// ANSI escape codes for clean terminal styling without third-party dependencies

const isColorSupported = !process.env.NO_COLOR && (process.stdout.isTTY || process.env.FORCE_COLOR);

function wrap(code, close = 39) {
  return (str) => (isColorSupported ? `\x1b[${code}m${str}\x1b[${close}m` : String(str));
}

export const c = {
  bold: (str) => (isColorSupported ? `\x1b[1m${str}\x1b[22m` : String(str)),
  dim: (str) => (isColorSupported ? `\x1b[2m${str}\x1b[22m` : String(str)),
  cyan: wrap(36),
  green: wrap(32),
  yellow: wrap(33),
  blue: wrap(34),
  magenta: wrap(35),
  red: wrap(31),
  gray: wrap(90),
  white: wrap(37),
};
