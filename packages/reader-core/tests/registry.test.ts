import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { listedIntents, readIntentRegistry } from "../src/intents/registry.ts";
import { resolveIntents } from "../src/intents/resolve.ts";

let root: string;
let intents: string;
const uuid = "019f7ffe-9dd5-7d44-ae3d-de8e2f5f16c4";
const entry = { uuid, status: "in-flight", dirName: "renamed" };

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "andon-registry-"));
  intents = join(root, "aidlc/spaces/pay/intents");
  await mkdir(intents, { recursive: true });
});
afterEach(async () => rm(root, { recursive: true, force: true }));

async function record(name: string, raw: string, withState = true) {
  const dir = join(intents, name);
  await mkdir(dir, { recursive: true });
  if (withState) await writeFile(join(dir, "aidlc-state.md"), "state");
  await writeFile(join(dir, "aidlc-intent.json"), raw);
}

describe("AI-DLC space and record registry entries", () => {
  it("merges both complete sides of a JSONC diff3 conflict once by UUID, ours first", () => {
    const text = [
      "\uFEFF[ // team's registry",
      '  {"uuid":"shared"},',
      "<<<<<<< HEAD",
      '  {"uuid":"one","status":"complete"},',
      "||||||| base",
      '  {"uuid":"base"},',
      "=======",
      '  {"uuid":"one","status":"paused"}, {"uuid":"two"},',
      ">>>>>>> team",
      "]",
    ].join("\r\n");
    expect(listedIntents(text)).toEqual([
      { uuid: "shared" },
      { uuid: "one", status: "complete" },
      { uuid: "two" },
    ]);
  });

  it("reads a valid side and never silently parses the prefix of a broken list", () => {
    expect(listedIntents('<<<<<<< ours\nbroken\n=======\n[{"uuid":"two"}]\n>>>>>>> theirs'))
      .toEqual([{ uuid: "two" }]);
    expect(listedIntents('[{"uuid":"one"}]other')).toBeNull();
    expect(listedIntents("<<<<<<< ours\nbad\n=======\ninvalid\n>>>>>>> theirs")).toBeNull();
  });

  it("keeps literal quotes, comment markers and commas in strings while reading JSONC", () => {
    const first = { uuid, note: 'a" // /* x */ ,] ,} \\', url: "https://example.org/a" };
    const text = "/* start */ [" + JSON.stringify(first)
      + ', // comment\r\n {"uuid":"b", "names": [1, /* gap */ 2,],}, /* end */ ] // note';
    expect(listedIntents(text)).toEqual([first, { uuid: "b", names: [1, 2] }]);
  });

  it.each(["[,]", "[{},,]", "[{,}]", "[1/**/2]", "[],", "[] /*", "[] /* ok */ {}", '["abc]'])(
    "does not repair invalid JSONC %s",
    (text) => expect(listedIntents(text)).toBeNull(),
  );

  it("uses the actual folder, ignoring a path in the entry, and orders the picker by UUIDv7", async () => {
    await record("z", JSON.stringify({ ...entry, dirName: "../../other" }));
    await record("a", JSON.stringify({ ...entry, uuid: "019f7ffe-9dd4-7d44-ae3d-de8e2f5f16c4" }));
    const rows = await readIntentRegistry(root, "pay", ["z"]);
    expect(rows).toEqual([{ ...entry, dirName: "z" }]);
    expect(await resolveIntents(root, "pay")).toMatchObject({ value: { all: ["z", "a"] } });
  });

  it("gives the space's entries precedence by directory and UUID", async () => {
    await record("taken", JSON.stringify(entry));
    await record("copy", JSON.stringify({ ...entry, uuid: "shared" }));
    const shared = [{ dirName: "taken", uuid: "first" }, { dirName: "elsewhere", uuid: "shared" }];
    await writeFile(join(intents, "intents.json"), JSON.stringify(shared));
    expect(await readIntentRegistry(root, "pay", ["copy", "taken"])).toEqual(shared);
  });

  it("keeps archived records visible but selects them only by an explicit cursor", async () => {
    await record("archived", JSON.stringify({ ...entry, status: " Archived " }));
    const selection = async () => resolveIntents(root, "pay");
    expect(await selection()).toMatchObject({ value: { all: ["archived"], active: null } });
    await record("current", JSON.stringify({ uuid: "team", status: "in-flight" }));
    expect(await selection()).toMatchObject({ value: { active: "current" } });
    await writeFile(join(intents, "active-intent"), "archived\n");
    expect(await selection()).toMatchObject({ value: { active: "archived" } });
  });

  it("keeps valid builds despite a corrupt list without accepting broken, oversized or stale entries", async () => {
    await writeFile(join(intents, "intents.json"), "invalid");
    await record("good", JSON.stringify(entry));
    await record("bad", "not JSON");
    await record("silent", "{}", false);
    await record("huge", " ".repeat(256 * 1024) + "{}");
    await record("invalid", JSON.stringify({ uuid: 42 }));
    await record("stale", JSON.stringify({ uuid: "old" }), false);
    const warnings: string[] = [];
    const rows = await readIntentRegistry(root, "pay",
      ["bad", "good", "silent", "huge", "invalid", "stale", "../other"], { warnings });
    expect(rows).toEqual([{ ...entry, dirName: "good" }]);
    expect(warnings.join(" ")).toContain("bad/aidlc-intent.json: invalid JSON");
    expect(warnings.join(" ")).toContain("file-too-large");
    expect(await readIntentRegistry(root, "../pay", ["good"])).toEqual([]);
  });

  it("does not follow a sibling record's metadata through a directory link", async () => {
    await record("real", JSON.stringify(entry));
    await symlink(join(intents, "real"), join(intents, "alias"), "junction");
    expect(await readIntentRegistry(root, "pay", ["alias"])).toEqual([]);
  });
});
