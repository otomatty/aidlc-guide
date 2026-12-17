const SEMVER_RE = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;

export type Semver = {
  major: number;
  minor: number;
  patch: number;
  prerelease: string;
};

export function parseSemver(input: string): Semver | null {
  const raw = stripVersionPrefix(input);
  const match = SEMVER_RE.exec(raw);
  if (match === null) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] ?? "",
  };
}

export function compareSemver(left: Semver, right: Semver): number {
  if (left.major !== right.major) return left.major - right.major;
  if (left.minor !== right.minor) return left.minor - right.minor;
  if (left.patch !== right.patch) return left.patch - right.patch;
  if (left.prerelease === right.prerelease) return 0;
  if (left.prerelease === "") return 1;
  if (right.prerelease === "") return -1;
  return comparePrerelease(left.prerelease, right.prerelease);
}

function stripVersionPrefix(input: string): string {
  return input.startsWith("v") || input.startsWith("V") ? input.slice(1) : input;
}

function comparePrerelease(left: string, right: string): number {
  const leftParts = left.split(".");
  const rightParts = right.split(".");
  const length = Math.max(leftParts.length, rightParts.length);
  for (let index = 0; index < length; index++) {
    const leftPart = leftParts[index];
    const rightPart = rightParts[index];
    if (leftPart === undefined) return -1;
    if (rightPart === undefined) return 1;
    const leftNumeric = NUMERIC_IDENT.test(leftPart);
    const rightNumeric = NUMERIC_IDENT.test(rightPart);
    if (leftNumeric && rightNumeric) {
      const compared = Number(leftPart) - Number(rightPart);
      if (compared !== 0) return compared;
      continue;
    }
    if (leftNumeric) return -1;
    if (rightNumeric) return 1;
    if (leftPart < rightPart) return -1;
    if (leftPart > rightPart) return 1;
  }
  return 0;
}

const NUMERIC_IDENT = /^\d+$/;
