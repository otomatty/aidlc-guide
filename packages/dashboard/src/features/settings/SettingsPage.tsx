import { WORKFLOWS_TARGET_VERSION, type WorkflowsManagementState } from "@andon/shared-types";
import { DownloadIcon, PuzzleIcon, RefreshCwIcon } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useDispatch } from "@/store/context.tsx";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { IconTile } from "@/components/ui/icon-tile";
import { inVsCodeWebview, vsCodeApi } from "@/services/vscode-api.ts";

/** セットアップとプラグインの入口、プロジェクトの更新・修復をまとめた設定画面。 */
export function SettingsPage(): ReactNode {
  const dispatch = useDispatch();
  const inIde = inVsCodeWebview();
  const heading = useRef<HTMLHeadingElement>(null);
  const [workflows, setWorkflows] = useState<WorkflowsManagementState | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!inIde) return;
    const receive = ({ data }: MessageEvent) => {
      if (data?.type === "workflows-management" && Array.isArray(data.state?.tools)) {
        setWorkflows(data.state);
        setError(null);
      }
      if (data?.type === "workflows-management-error" && typeof data.message === "string")
        setError(data.message);
    };
    window.addEventListener("message", receive);
    const refresh = () => vsCodeApi()?.postMessage({ type: "get-workflows-management" });
    window.addEventListener("focus", refresh);
    refresh();
    return () => {
      window.removeEventListener("message", receive);
      window.removeEventListener("focus", refresh);
    };
  }, [inIde]);

  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <main
      className="mx-auto flex w-full min-w-0 max-w-4xl flex-col gap-6 p-4 wrap-anywhere"
      aria-labelledby="settings-heading"
      data-testid="settings-page"
    >
      <h1 id="settings-heading" className="text-page-title font-bold" ref={heading} tabIndex={-1}>
        設定
      </h1>
      <div className="grid gap-4 md:grid-cols-2">
        <section aria-labelledby="settings-setup-title">
          <Card size="lg" className="h-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-3">
                <IconTile>
                  <DownloadIcon />
                </IconTile>
                <h2 id="settings-setup-title">セットアップ</h2>
              </CardTitle>
              <CardDescription>
                {inIde
                  ? "初めて使う方や既存プロジェクトに参加する方は、ここで CLI と作業環境を準備します。設定済みの場合は「ツールを追加」を選べます。"
                  : "IDE で対象のプロジェクトを開き、VS Code または Cursor の拡張機能でセットアップしてください。"}
              </CardDescription>
            </CardHeader>
            {inIde ? (
              <CardFooter className="mt-auto">
                <Button
                  type="button"
                  onClick={() => vsCodeApi()?.postMessage({ type: "open-workflows-setup" })}
                >
                  セットアップを開く
                </Button>
              </CardFooter>
            ) : null}
          </Card>
        </section>
        <section aria-labelledby="settings-plugins-title">
          <Card size="lg" className="h-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-3">
                <IconTile>
                  <PuzzleIcon />
                </IconTile>
                <h2 id="settings-plugins-title">プラグイン</h2>
              </CardTitle>
              <CardDescription>
                同梱のプラグインと導入条件を確認できます。試験版の focus は Claude Code
                だけを使うプロジェクト向けです。
              </CardDescription>
            </CardHeader>
            <CardFooter className="mt-auto">
              <Button
                type="button"
                variant="outline"
                data-testid="settings-plugins-open"
                onClick={() => dispatch({ type: "plugins", open: true })}
              >
                {inIde ? "プラグインを管理" : "プラグインを見る"}
              </Button>
            </CardFooter>
          </Card>
        </section>
      </div>
      <section aria-labelledby="settings-workflows-update-title">
        <Card size="lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-3">
              <IconTile>
                <RefreshCwIcon />
              </IconTile>
              <h2 id="settings-workflows-update-title">更新・修復</h2>
            </CardTitle>
            <CardDescription>
              {inIde
                ? "この PC とプロジェクトを、AI-DLC Guide の対応版にそろえます。拡張機能自体の更新はエディターの拡張機能画面で確認してください。"
                : "更新はVS Code / Cursorの拡張機能で行います。IDE で AI-DLC Guide を開き、設定から更新画面へ進んでください。"}
            </CardDescription>
          </CardHeader>
          {inIde ? (
            <CardContent className="flex flex-col gap-3">
              <dl className="grid overflow-hidden rounded-md border sm:grid-cols-2">
                <div className="flex flex-col gap-0.5 px-4 py-3">
                  <dt className="text-xs font-semibold text-muted-foreground">更新先バージョン</dt>
                  <dd className="text-base font-bold">
                    {workflows?.target ?? WORKFLOWS_TARGET_VERSION}
                  </dd>
                </div>
                {workflows ? (
                  <div className="flex flex-col gap-0.5 border-t px-4 py-3 sm:border-t-0 sm:border-l">
                    <dt className="text-xs font-semibold text-muted-foreground">
                      対象プロジェクト
                    </dt>
                    <dd className="font-mono text-sm break-all">{workflows.root}</dd>
                  </div>
                ) : null}
              </dl>
              {workflows ? (
                <ul
                  aria-label="設定済みツール"
                  className="m-0 flex list-none flex-wrap gap-1.5 p-0"
                >
                  {workflows.tools.map((tool) => (
                    <li key={tool.id}>
                      <Badge variant="secondary">
                        {tool.label}：{tool.version ?? "確認が必要"}
                      </Badge>
                    </li>
                  ))}
                </ul>
              ) : null}
              <p role="status">{error ?? workflows?.message ?? "設定状態を確認しています…"}</p>
              <p>リポジトリの更新は、このプロジェクトに設定済みのすべてのツールが対象です。</p>
            </CardContent>
          ) : null}
          {inIde ? (
            <CardFooter className="flex flex-wrap gap-2">
              <Button
                type="button"
                onClick={() => vsCodeApi()?.postMessage({ type: "open-workflows-update" })}
              >
                更新画面を開く
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => vsCodeApi()?.postMessage({ type: "get-workflows-management" })}
              >
                状態を再確認
              </Button>
            </CardFooter>
          ) : null}
        </Card>
      </section>
    </main>
  );
}
