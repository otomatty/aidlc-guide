import { useFetchView } from "@/hooks/useFetchView.ts";
import { fetchStageModels } from "@/services/api.ts";
import { viewValue } from "@/store/state.ts";

/** Only mounted on the usage tab, scoped to the selected intent and stage. */
export function RecordedModels({ slug, refresh }: { slug: string; refresh: number }) {
  const view = useFetchView(fetchStageModels, [refresh], { keepPrevious: true });
  const models = view && viewValue(view)?.observed?.[slug];
  if (!Array.isArray(models) || models.length === 0) return null;

  return (
    <div className="mb-3 rounded-md border px-4 py-3 text-sm wrap-anywhere">
      <p>
        記録された使用モデル　<strong>{models.join("、")}</strong>
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        この工程の Claude の使用記録です。再実行やレビューを含みます。
      </p>
    </div>
  );
}
