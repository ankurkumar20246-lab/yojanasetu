import { createElement, useMemo, type ReactElement, type SVGProps } from "react";

/**
 * Safely renders the inline QR SVG produced by the bundled qrcode renderer.
 * The markup is parsed and re-created as React elements from a strict allowlist
 * of SVG tags and presentation attributes, so no HTML string is injected.
 */

type AllowedTag = "svg" | "g" | "path" | "rect" | "defs" | "clipPath";

const TAG_MAP: Readonly<Record<string, AllowedTag>> = {
  svg: "svg",
  g: "g",
  path: "path",
  rect: "rect",
  defs: "defs",
  clippath: "clipPath",
};

function readAttributes(element: Element): SVGProps<SVGElement> {
  const props: SVGProps<SVGElement> = {};
  for (const attribute of Array.from(element.attributes)) {
    const value = attribute.value;
    switch (attribute.name) {
      case "width":
        props.width = value;
        break;
      case "height":
        props.height = value;
        break;
      case "viewBox":
        props.viewBox = value;
        break;
      case "preserveAspectRatio":
        props.preserveAspectRatio = value;
        break;
      case "shape-rendering":
        props.shapeRendering = value;
        break;
      case "fill":
        props.fill = value;
        break;
      case "fill-rule":
        if (value === "evenodd" || value === "nonzero" || value === "inherit") {
          props.fillRule = value;
        }
        break;
      case "stroke":
        props.stroke = value;
        break;
      case "stroke-width":
        props.strokeWidth = value;
        break;
      case "stroke-linecap":
        if (value === "butt" || value === "round" || value === "square" || value === "inherit") {
          props.strokeLinecap = value;
        }
        break;
      case "stroke-linejoin":
        if (value === "bevel" || value === "miter" || value === "round" || value === "inherit") {
          props.strokeLinejoin = value;
        }
        break;
      case "d":
        props.d = value;
        break;
      case "transform":
        props.transform = value;
        break;
      case "clip-path":
        props.clipPath = value;
        break;
      case "opacity":
        props.opacity = value;
        break;
      default:
        break;
    }
  }
  return props;
}

function toReactSvg(element: Element, key: string): ReactElement | null {
  const tag = TAG_MAP[element.localName.toLowerCase()];
  if (!tag) return null;
  const children: ReactElement[] = Array.from(element.children)
    .map((child, index) => toReactSvg(child, `${key}-${index}`))
    .filter((child): child is ReactElement => child !== null);
  return createElement(tag, { ...readAttributes(element), key }, ...children);
}

export function QrSvg({ svg, label }: { readonly svg: string; readonly label: string }) {
  const element = useMemo(() => {
    const document = new DOMParser().parseFromString(svg, "image/svg+xml");
    const root = document.documentElement;
    if (root.localName.toLowerCase() !== "svg") return null;
    if (document.getElementsByTagName("parsererror").length > 0) return null;
    return toReactSvg(root, "qr");
  }, [svg]);

  return (
    <div className="qr-frame" role="img" aria-label={label}>
      {element}
    </div>
  );
}
