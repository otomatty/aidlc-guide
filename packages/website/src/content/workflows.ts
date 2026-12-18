import manifest from "../../../../docs/official-docs.manifest.json";

export const workflowVersion = `v${manifest.sourceVersion}`;
const upstream = "https://github.com/awslabs/aidlc-workflows";
export const officialGuide = `${upstream}/blob/${manifest.upstreamSha}/docs/guide/`;
