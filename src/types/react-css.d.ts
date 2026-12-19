import "react";

// Allow CSS custom properties (e.g. style={{ "--accent": "#e8939b" }}), used throughout the legacy markup.
declare module "react" {
  interface CSSProperties {
    [key: `--${string}`]: string | number | undefined;
  }
}
