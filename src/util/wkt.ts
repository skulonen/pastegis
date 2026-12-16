import Point from "@arcgis/core/geometry/Point";
import Polyline from "@arcgis/core/geometry/Polyline";
import Polygon from "@arcgis/core/geometry/Polygon";
import Multipoint from "@arcgis/core/geometry/Multipoint";

const parsers = {
  POINT: parsePoint,
  LINESTRING: parseLineString,
  POLYGON: parsePolygon,
  MULTIPOINT: parseMultiPoint,
  MULTILINESTRING: parseMultiLineString,
  MULTIPOLYGON: parseMultiPolygon,
};

export function parseWKT(wkt: string) {
  const match = wkt
    .trim()
    .match(
      /^(POINT|LINESTRING|POLYGON|MULTIPOINT|MULTILINESTRING|MULTIPOLYGON)\s*(?:Z\s*)?(.+)$/i,
    );

  if (!match) {
    return undefined;
  }

  const type = match[1].toUpperCase() as keyof typeof parsers;
  const body = match[2].trim();
  return parsers[type](body);
}

function trimParentheses(value: string) {
  const trimmed = value.trim();

  if (!trimmed.startsWith("(") || !trimmed.endsWith(")")) {
    throw new Error("Invalid WKT parentheses");
  }

  return trimmed.slice(1, -1).trim();
}

function splitTopLevel(value: string) {
  const trimmed = trimParentheses(value);

  // Split a WKT expression by commas at the top level
  const result: string[] = [];
  let depth = 0;
  let start = 0;

  for (let i = 0; i < trimmed.length; i++) {
    if (trimmed[i] == "(") {
      depth++;
    } else if (trimmed[i] == ")") {
      depth--;
    }

    if (depth < 0) {
      throw new Error("Invalid WKT parentheses");
    }

    if (trimmed[i] == "," && depth == 0) {
      result.push(trimmed.slice(start, i).trim());
      start = i + 1;
    }
  }

  if (depth != 0) {
    throw new Error("Invalid WKT parentheses");
  }

  result.push(trimmed.slice(start).trim());

  return result;
}

function parseCoordinate(value: string) {
  return value.trim().split(/\s+/).map(Number);
}

function parseCoordinates(value: string) {
  return splitTopLevel(value).map(parseCoordinate);
}

function parsePoint(value: string) {
  const coordinate = parseCoordinate(trimParentheses(value));

  return new Point({
    x: coordinate[0],
    y: coordinate[1],
    z: coordinate[2],
    hasZ: coordinate.length > 2,
  });
}

function parseLineString(value: string) {
  const path = parseCoordinates(value);

  return new Polyline({ paths: [path] });
}

function parsePolygon(value: string) {
  const rings = splitTopLevel(value).map(parseCoordinates);

  return new Polygon({ rings });
}

function parseMultiPoint(value: string) {
  const points = splitTopLevel(value).map((part) => {
    const value = part.startsWith("(") ? trimParentheses(part) : part;

    return parseCoordinate(value);
  });

  return new Multipoint({ points });
}

function parseMultiLineString(value: string) {
  const paths = splitTopLevel(value).map(parseCoordinates);

  return new Polyline({ paths });
}

function parseMultiPolygon(value: string) {
  const rings = splitTopLevel(value).flatMap((polygon) =>
    splitTopLevel(polygon).map(parseCoordinates),
  );

  return new Polygon({ rings });
}
