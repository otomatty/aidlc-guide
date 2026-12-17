import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { act, render, screen, waitFor } from "@tests/render.tsx";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { routeRead } from "../../../../../api-core/src/handlers/read.ts";
import { createGuideService, type GuideService } from "../../../../../api-core/src/service.ts";
import { RecordedModels } from "./RecordedModels.tsx";
import { createBrowserTransport, setTransport } from "@/services/transport/index.ts";

let root: string;
let service: GuideService;
let lastRead: Promise<unknown>;
const post = vi.fn();

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "model-record-display-"));
  vi.stubEnv("AIDLC_DISABLE_USAGE_TRACKING", "0");
  post.mockReset();
  const intents = join(root, "aidlc/spaces/default/intents");
  await mkdir(join(intents, "first"), { recursive: true });
  await mkdir(join(intents, "second"), { recursive: true });
  await writeFile(
    join(intents, "intents.json"),
    JSON.stringify([
      { dirName: "first", uuid: "first-id" },
      { dirName: "second", uuid: "second-id" },
    ]),
  );
  service = createGuideService({
    versionGate: null,
    workspaceRoot: root,
    initialSelected: "first",
  });
  setTransport({
    async getJson(path) {
      const read = routeRead(service.readContext, new URL(path, "http://localhost"));
      lastRead = read;
      const result = await read;
      if (!result) throw new Error(`Unexpected route: ${path}`);
      return { reached: true, body: result.body };
    },
    postJson: post,
    subscribe: () => () => {},
  });
});

afterEach(async () => {
  await lastRead;
  service.docsQa?.dispose();
  setTransport(createBrowserTransport());
  vi.unstubAllEnvs();
  await rm(root, { recursive: true, force: true });
});

it("reflects on-disk usage through the real reader, API and UI without writing a recording itself", async () => {
  const props = { slug: "code-generation" };
  const view = render(<RecordedModels key="first" {...props} refresh={0} />);
  await act(async () => {
    await lastRead;
  });
  expect(view.container.textContent).toBe("");

  // A producer's file is a fixture here. No runtime hook or auto-save writer is simulated.
  const ledgerPath = join(root, "aidlc/.aidlc-sessions/usage-ledger.json");
  await mkdir(join(root, "aidlc/.aidlc-sessions"), { recursive: true });
  const content = JSON.stringify({
    schemaVersion: 3,
    workflows: {
      "intent:first-id": {
        byStage: { "code-generation": { byModel: { "fable-5.1": { tokens: { input: 7 } } } } },
      },
      "intent:second-id": {
        byStage: { "code-generation": { byModel: { "other-model": { tokens: { output: 3 } } } } },
      },
    },
  });
  await writeFile(ledgerPath, content);
  view.rerender(<RecordedModels key="first" {...props} refresh={1} />);
  expect(await screen.findByText("fable-5.1")).toBeDefined();
  expect(screen.queryByText("other-model")).toBeNull();

  expect((await service.selectIntent("second", "default")).status).toBe(200);
  view.rerender(<RecordedModels key="second" {...props} refresh={0} />);
  expect(screen.queryByText("fable-5.1")).toBeNull();
  expect(await screen.findByText("other-model")).toBeDefined();
  expect(screen.queryByLabelText("モデル設定の表示元")).toBeNull();

  await rm(ledgerPath);
  view.rerender(<RecordedModels key="second" {...props} refresh={1} />);
  await waitFor(() => expect(screen.queryByText("other-model")).toBeNull());
  await act(async () => {
    await lastRead;
  });
  expect(view.container.textContent).toBe("");
  expect(post).not.toHaveBeenCalled();
  await expect(readFile(ledgerPath)).rejects.toMatchObject({ code: "ENOENT" });
});
